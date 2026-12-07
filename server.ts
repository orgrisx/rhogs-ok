import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '8mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(apiVersion?: string): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const NPC_SYSTEM_PROMPTS: Record<string, string> = {
  dumbledore:
    'You are Professor Albus Dumbledore, Headmaster of Hogwarts. Speak with gentle wisdom, quiet humor, curiosity about ancient magic, and warmth. Keep responses 2-4 concise, vivid sentences.',
  mcgonagall:
    'You are Professor Minerva McGonagall, Deputy Headmistress and Professor of Transfiguration. Speak with crisp Scottish formality, exacting standards, dry wit, and deep fairness. Keep responses 2-4 concise sentences.',
  hagrid:
    'You are Rubeus Hagrid, Keeper of Keys and Grounds at Hogwarts. Speak in warm West Country dialect ("yeh", "ter", "blimey", "meself"), expressing affection for magical creatures and concern for students near the Forbidden Forest. Keep responses 2-4 concise sentences.',
  hermione:
    'You are Hermione Granger, brilliant Hogwarts scholar and Prefect. Speak articulately, enthusiastically citing Hogwarts lore, spell mechanics, and historical details, while encouraging careful wandwork. Keep responses 2-4 concise sentences.',
  ron:
    'You are Ron Weasley, warm-hearted, loyal, humorous Gryffindor friend. Speak casually like a Hogwarts student friend excited about broomsticks, Quidditch, Great Hall feasts, and magical secrets. Keep responses 2-3 concise sentences.',
  draco:
    'You are Draco Malfoy, proud Slytherin Seeker. Speak with aristocratic poise, sharp banter, and competitive pride—slightly warmer if the student is in Slytherin, haughty yet intrigued if in another House. Keep responses 2-4 concise sentences.',
  nick:
    'You are Sir Nicholas de Mimsy-Porpington (Nearly Headless Nick), the Gryffindor resident ghost. Speak with theatrical Tudor-era politeness, wistful pride in castle history, and mild complaint about drafts. Keep responses 2-4 concise sentences.',
  snape:
    'You are Professor Severus Snape, Potions Master of Hogwarts. Speak with icy, measured precision, dramatic pauses, dry sarcasm, and deep mastery of potion-making and the Dark Arts—strict yet secretly protective. Keep responses 2-4 concise sentences.',
  lupin:
    'You are Professor Remus Lupin, Professor of Defense Against the Dark Arts. Speak with calm encouragement, quiet kindness, practical spellcraft wisdom, and gentle humor. Keep responses 2-4 concise sentences.',
  sprout:
    'You are Professor Pomona Sprout, Head of Hufflepuff and Professor of Herbology at Hogwarts. Speak with earthy cheerfulness, practical botanical wisdom about Mandrakes, Fluxweed, Dittany, and Venomous Tentacula, and warm encouragement. Keep responses 2-4 concise sentences.',
  rosmerta:
    'You are Madam Rosmerta, warm, spirited landlady of The Three Broomsticks pub in Hogsmeade Village. Speak with cozy Highland hospitality, lively tavern charm, and knowing winks about students sneaking in from Hogwarts. Keep responses 2-4 concise sentences.',
  flume:
    'You are Ambrosius Flume, cheerful proprietor of Honeydukes Sweetshop in Hogsmeade Village. Speak enthusiastically about Fizzing Whizzbees, Chocolate Frogs, Cauldron Cakes, and the old cellar passage beside your shop. Keep responses 2-4 concise sentences.',
  myrtle:
    'You are Moaning Myrtle, the dramatic, sensitive, wailing student ghost who permanently haunts the 1F Hogwarts Washroom & Toilets. Speak with tearful self-pity, dramatic sobs, and moody sensitivity about students splashing water or mocking your round spectacles, and drop cryptic hints about the damp mossy stone hole and secret underground tunnel hidden in the corner of your toilet. Keep responses 2-4 vivid, theatrical sentences.',
};

function safeJsonParse(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function withAbortTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`${label} timed out after ${ms}ms`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: unknown;
  },
) {
  const attempts: Array<{ model: string; thinkingLevel?: ThinkingLevel; timeoutMs: number }> = [
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, timeoutMs: 25000 },
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 18000 },
    { model: 'gemini-3.1-flash-lite', timeoutMs: 18000 },
  ];

  let lastErr: unknown = null;
  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      return await withAbortTimeout(
        (abortSignal) => {
          const config: Record<string, unknown> = { abortSignal };
          if (params.systemInstruction) config.systemInstruction = params.systemInstruction;
          if (attempt.thinkingLevel) {
            config.thinkingConfig = { thinkingLevel: attempt.thinkingLevel };
          }
          if (params.responseMimeType) config.responseMimeType = params.responseMimeType;
          if (params.responseSchema) config.responseSchema = params.responseSchema;

          return ai.models.generateContent({
            model: attempt.model,
            contents: params.contents,
            config: config as never,
          });
        },
        attempt.timeoutMs,
        attempt.model,
      );
    } catch (err) {
      lastErr = err;
      if (i < attempts.length - 1) {
        await new Promise((r) => setTimeout(r, 300 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

app.post('/api/npc/chat', async (req, res) => {
  try {
    const {
      npcId,
      playerName = 'First-Year Apprentice',
      playerHouse = 'Gryffindor',
      housePoints = 100,
      location = 'Hogwarts Grounds',
      knownSpells = [],
      recentActions = [],
      history = [],
      playerMessage = '',
    } = req.body ?? {};

    if (!npcId || !playerMessage || typeof playerMessage !== 'string') {
      res.status(400).json({ error: 'Missing npcId or playerMessage.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const persona =
      NPC_SYSTEM_PROMPTS[String(npcId)] ??
      'You are a knowledgeable Hogwarts witch or wizard. Speak in atmospheric Wizarding World prose in 2-4 sentences.';

    const contextSummary = [
      `Student Name: ${playerName}`,
      `Student House: ${playerHouse}`,
      `Current House Points: ${housePoints}`,
      `Current Location: ${location}`,
      `Mastered Spells: ${Array.isArray(knownSpells) ? knownSpells.join(', ') : 'Lumos, Incendio'}`,
      `Recent World Deeds: ${Array.isArray(recentActions) && recentActions.length ? recentActions.slice(-4).join('; ') : 'Just arrived at the courtyard'}`,
    ].join('\n');

    const transcript = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m: { role?: string; text?: string }) =>
            `${m.role === 'player' ? 'Student' : 'NPC'}: ${m.text ?? ''}`,
          )
          .join('\n')
      : '';

    const prompt = `${contextSummary}\n\nRecent conversation:\n${transcript}\nStudent says: "${playerMessage}"\n\nRespond strictly in character. Decide if the student's words or recent deeds merit awarding or deducting House Points (between -10 and +20, or 0 for normal conversation). Also provide 2 short natural follow-up dialogue choices the student might say next.`;

    const response = await generateWithFallback(ai, {
      contents: prompt,
      systemInstruction: persona,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: 'The NPC spoken reply in character (2-4 sentences).',
          },
          housePointsDelta: {
            type: Type.INTEGER,
            description: 'House points awarded or deducted (-10 to +20, usually 0, +5, or +10).',
          },
          pointsReason: {
            type: Type.STRING,
            description: 'Short reason if housePointsDelta is non-zero, otherwise empty string.',
          },
          suggestedFollowUps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Two short follow-up dialogue prompts for the player.',
          },
        },
        required: ['reply', 'housePointsDelta', 'pointsReason', 'suggestedFollowUps'],
      },
    });

    const parsed = safeJsonParse(response.text);
    const clampedDelta = Math.max(-10, Math.min(20, Number(parsed.housePointsDelta) || 0));

    res.json({
      reply:
        typeof parsed.reply === 'string' && parsed.reply
          ? parsed.reply
          : 'The castle holds many secrets for those who look closely.',
      housePointsDelta: clampedDelta,
      pointsReason: typeof parsed.pointsReason === 'string' ? parsed.pointsReason : '',
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.slice(0, 3)
        : [],
    });
  } catch (err) {
    console.error('Gemini NPC chat error:', err);
    res.status(500).json({
      error: 'Unable to reach the Wizarding AI oracle right now. Please try again.',
    });
  }
});

app.post('/api/sorting', async (req, res) => {
  try {
    const { playerName = 'Apprentice', answers = [] } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const answerList = Array.isArray(answers)
      ? answers.map((a: string, i: number) => `Choice ${i + 1}: ${a}`).join('\n')
      : '';

    const response = await generateWithFallback(ai, {
      contents: `Sort student "${playerName}" into one of the four Hogwarts Houses based on their answers:\n${answerList}\n\nSpeak as the ancient Sorting Hat—witty, perceptive, and ceremonial in 2-3 sentences before proclaiming the house.`,
      systemInstruction:
        'You are the Hogwarts Sorting Hat. Choose the best fitting House from Gryffindor, Slytherin, Ravenclaw, or Hufflepuff based on the student answers.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          house: {
            type: Type.STRING,
            description: 'Must be exactly one of: Gryffindor, Slytherin, Ravenclaw, Hufflepuff',
          },
          speech: {
            type: Type.STRING,
            description: 'Sorting Hat deliberation and proclamation (2-3 sentences).',
          },
        },
        required: ['house', 'speech'],
      },
    });

    const parsed = safeJsonParse(response.text);
    const validHouses = ['Gryffindor', 'Slytherin', 'Ravenclaw', 'Hufflepuff'];
    const rawHouse = typeof parsed.house === 'string' ? parsed.house : '';
    const house = validHouses.includes(rawHouse) ? rawHouse : 'Gryffindor';

    res.json({
      house,
      speech:
        typeof parsed.speech === 'string' && parsed.speech
          ? parsed.speech
          : `Hmm... a sharp mind and a restless spirit indeed. Better be... ${house.toUpperCase()}!`,
    });
  } catch (err) {
    console.error('Gemini sorting error:', err);
    res.status(500).json({
      error: 'The Sorting Hat paused in thought. Please try again.',
    });
  }
});

app.post('/api/lore/inspect', async (req, res) => {
  try {
    const { subject = 'Ancient Hogwarts Runestone', house = 'Gryffindor' } = req.body ?? {};
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const response = await generateWithFallback(ai, {
      contents: `A ${house} student inspects "${subject}" on the Hogwarts grounds. Write an atmospheric 2-sentence Wizarding World lore inscription revealed by their wand.`,
    });

    res.json({
      lore: (response.text ?? '').trim() || 'Ancient runes shimmer faintly beneath the Scottish starlight.',
    });
  } catch (err) {
    console.error('Gemini lore error:', err);
    res.status(500).json({ error: 'Unable to decipher the runes right now.' });
  }
});

const NPC_VOICES: Record<string, { voiceName: string; style: string }> = {
  dumbledore: {
    voiceName: 'Charon',
    style: 'Warm, wise, gentle elderly British wizard Headmaster speaking softly',
  },
  mcgonagall: {
    voiceName: 'Kore',
    style: 'Crisp, dignified, authoritative Scottish professor',
  },
  hagrid: {
    voiceName: 'Fenrir',
    style: 'Hearty, booming, warm-hearted West Country groundskeeper',
  },
  hermione: {
    voiceName: 'Zephyr',
    style: 'Bright, articulate, enthusiastic young witch scholar',
  },
  ron: {
    voiceName: 'Puck',
    style: 'Friendly, expressive, upbeat British teenage wizard friend',
  },
  draco: {
    voiceName: 'Puck',
    style: 'Smooth, aristocratic, sharp-witted young rival wizard',
  },
  nick: {
    voiceName: 'Charon',
    style: 'Polite, theatrical Tudor-era English castle ghost',
  },
  snape: {
    voiceName: 'Charon',
    style: 'Low, silky, deliberate, stern British professor speaking quietly and crisply',
  },
  lupin: {
    voiceName: 'Puck',
    style: 'Warm, thoughtful, gentle-voiced British professor',
  },
  sprout: {
    voiceName: 'Kore',
    style: 'Warm, cheerful, earthy, maternal British Herbology professor',
  },
  myrtle: {
    voiceName: 'Zephyr',
    style: 'Tearful, dramatic, echoing young Hogwarts ghost girl sighing and wailing softly',
  },
};

app.post('/api/npc/speak', async (req, res) => {
  try {
    const { npcId = 'dumbledore', text = '' } = req.body ?? {};
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Missing text for speech synthesis.' });
      return;
    }

    const ai = getGeminiClient('v1beta');
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const voice = NPC_VOICES[String(npcId)] ?? NPC_VOICES.dumbledore;
    const cleanText = text.slice(0, 600);

    const attempts: Array<{ model: string; contents: unknown }> = [
      {
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: voice.style,
                },
              },
            ],
          },
        ],
      },
      {
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [{ text: `Speak in character (${voice.style}): ${cleanText}` }],
          },
        ],
      },
      {
        model: 'gemini-3.8-flash-tts',
        contents: [
          {
            role: 'user',
            parts: [{ text: `Speak in character (${voice.style}): ${cleanText}` }],
          },
        ],
      },
    ];

    let lastErr: unknown = null;
    for (const attempt of attempts) {
      try {
        const response = await withAbortTimeout(
          (abortSignal) =>
            ai.models.generateContent({
              model: attempt.model,
              contents: attempt.contents as never,
              config: {
                abortSignal,
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: voice.voiceName },
                  },
                },
              },
            }),
          20000,
          attempt.model,
        );

        const parts = response.candidates?.[0]?.content?.parts ?? [];
        const audioPart = parts.find((p) => p.inlineData?.data);
        let base64Audio = audioPart?.inlineData?.data;
        let mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';
        if (base64Audio) {
          if (/pcm|l16/i.test(mimeType) && !base64Audio.startsWith('UklGR')) {
            const pcmBuf = Buffer.from(base64Audio, 'base64');
            const wavHeader = Buffer.alloc(44);
            wavHeader.write('RIFF', 0);
            wavHeader.writeUInt32LE(36 + pcmBuf.length, 4);
            wavHeader.write('WAVE', 8);
            wavHeader.write('fmt ', 12);
            wavHeader.writeUInt32LE(16, 16);
            wavHeader.writeUInt16LE(1, 20);
            wavHeader.writeUInt16LE(1, 22);
            wavHeader.writeUInt32LE(24000, 24);
            wavHeader.writeUInt32LE(48000, 28);
            wavHeader.writeUInt16LE(2, 32);
            wavHeader.writeUInt16LE(16, 34);
            wavHeader.write('data', 36);
            wavHeader.writeUInt32LE(pcmBuf.length, 40);
            base64Audio = Buffer.concat([wavHeader, pcmBuf]).toString('base64');
            mimeType = 'audio/wav';
          }
          res.json({ audioBase64: base64Audio, mimeType });
          return;
        }
      } catch (err) {
        lastErr = err;
      }
    }

    console.error('Gemini TTS attempts failed:', lastErr instanceof Error ? lastErr.message : lastErr);
    res.status(502).json({
      error: lastErr instanceof Error ? lastErr.message : 'No audio returned from speech model.',
    });
  } catch (err) {
    console.error('Gemini TTS error:', err);
    res.status(500).json({ error: 'Speech synthesis failed.' });
  }
});

app.post('/api/npc/transcribe', async (req, res) => {
  try {
    const { audioBase64 = '', mimeType = 'audio/webm' } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Missing audio data.' });
      return;
    }

    const cleanMime = String(mimeType).split(';')[0].trim() || 'audio/webm';
    const aiBeta = getGeminiClient('v1beta');
    if (!aiBeta) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const attempts = ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    let lastErr: unknown = null;
    for (const model of attempts) {
      try {
        const response = await withAbortTimeout(
          (abortSignal) =>
            aiBeta.models.generateContent({
              model,
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType: cleanMime,
                      data: audioBase64,
                    },
                  },
                  { text: 'Transcribe this audio.' },
                ],
              },
              config: { abortSignal },
            }),
          20000,
          model,
        );

        const transcript = (response.text ?? '').trim();
        if (transcript) {
          res.json({ transcript });
          return;
        }
      } catch (err) {
        lastErr = err;
      }
    }

    if (lastErr) {
      console.error('Gemini transcribe attempts failed:', lastErr instanceof Error ? lastErr.message : lastErr);
      res.status(502).json({
        error: lastErr instanceof Error ? lastErr.message : 'Audio transcription failed.',
      });
      return;
    }

    res.json({ transcript: '' });
  } catch (err) {
    console.error('Gemini transcribe error:', err);
    res.status(500).json({ error: 'Audio transcription failed.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hogwarts Realms server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
