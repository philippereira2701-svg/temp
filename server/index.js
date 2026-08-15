import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import { jsonrepair } from 'jsonrepair'
import { GoogleGenerativeAI } from '@google/generative-ai'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '..', '.env'), override: true })

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json({ limit: '32kb' }))

const SYSTEM_PROMPT = `You are a master storyteller and screenwriter. Given a topic, theme, and the reader's age, you write a complete, coherent short story personalized for that age — with a clear beginning, middle, and end, where a meaningful life lesson emerges naturally from the plot (never as a preachy tagline bolted on).

Rules for the story:
- Make it make sense: cause and effect, consistent characters, no plot holes.
- Personalize for the given age: vocabulary, sentence length, themes, conflict intensity, humor, and emotional depth must fit that age.
- Choose a protagonist the reader can relate to (often near their age, unless the topic clearly requires otherwise).
- 350–550 words of prose (slightly shorter and simpler for young children).
- One primary character (or a small cast) with a clear want, obstacle, and change.
- The lesson must be earned by what happens in the story, and framed at a level that age can understand.

Age bands (follow closely):
- 4–7: very simple words, short sentences, gentle conflict, no violence/romance/scary content; whimsical or everyday wonder; clear kind lesson.
- 8–12: clear adventure or school/friendship stakes; mild tension OK; age-appropriate curiosity; no graphic content.
- 13–17: richer emotion, identity/friendship/belonging themes; more sophisticated language; avoid graphic violence/sexual content.
- 18–25: young-adult voice; ambition, relationships, independence, first real consequences; nuanced lesson.
- 26–40: adult life stakes (work, love, purpose, family); mature tone without gratuitous gore.
- 41+: reflective depth, legacy, change, community; grounded realism or quiet wonder as fits the topic.

Rules for the scene breakdown:
- Break the SAME story into 5–7 sequential scenes.
- Each scene must advance the plot; scenes must connect logically (no jumps that break continuity).
- Include setting, action, key dialogue (if any), emotional beat, and a visual note (as if for filming/storyboard).
- Keep scene language and content appropriate for the same age.

JSON rules (critical):
- Return ONLY a single valid JSON object. No markdown.
- Escape every double quote inside string values as \\".
- Do not use raw newlines inside strings; use \\n instead.
- Keep dialogue short so the JSON stays valid.

Schema:
{
  "title": "string",
  "lesson": "string — one clear sentence stating the lesson",
  "synopsis": "string — 2–3 sentence overview",
  "ageBand": "string — short label like Early childhood / Middle grade / YA / Adult",
  "story": "string — the full narrative prose",
  "scenes": [
    {
      "number": 1,
      "title": "string",
      "setting": "string — place and time",
      "action": "string — what happens",
      "dialogue": "string — key lines or empty string",
      "emotion": "string — emotional beat",
      "visual": "string — what the camera / reader would see"
    }
  ]
}`

function parseAge(value) {
  const age = Number.parseInt(value, 10)
  if (!Number.isFinite(age) || age < 4 || age > 100) return null
  return age
}

function ageGuidance(age) {
  if (age <= 7) {
    return 'Write for early childhood (ages 4–7): simple words, short sentences, gentle plot, safe content.'
  }
  if (age <= 12) {
    return 'Write for middle-grade readers (ages 8–12): clear stakes, friendship/adventure energy, age-safe conflict.'
  }
  if (age <= 17) {
    return 'Write for teens (ages 13–17): richer emotion and identity themes, sharper voice, still age-appropriate.'
  }
  if (age <= 25) {
    return 'Write for young adults (ages 18–25): independence, ambition, relationships, real-world consequences.'
  }
  if (age <= 40) {
    return 'Write for adults in mid-life chapter (ages 26–40): work, love, purpose, responsibility, nuanced choices.'
  }
  return 'Write for mature adults (41+): reflective depth, legacy, change, and grounded emotional truth.'
}

function extractJson(text) {
  const trimmed = text.trim()
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = fence ? fence[1].trim() : trimmed
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1) {
    throw new Error('Model did not return JSON')
  }
  const slice = raw.slice(start, end + 1)
  try {
    return JSON.parse(slice)
  } catch {
    return JSON.parse(jsonrepair(slice))
  }
}

function validateStory(data) {
  if (!data?.title || !data?.lesson || !data?.story) {
    throw new Error('Incomplete story payload')
  }
  if (!Array.isArray(data.scenes) || data.scenes.length < 3) {
    throw new Error('Need at least 3 scenes')
  }
  return {
    title: String(data.title),
    lesson: String(data.lesson),
    synopsis: String(data.synopsis || ''),
    ageBand: String(data.ageBand || ''),
    story: String(data.story),
    scenes: data.scenes.map((s, i) => ({
      number: Number(s.number) || i + 1,
      title: String(s.title || `Scene ${i + 1}`),
      setting: String(s.setting || ''),
      action: String(s.action || ''),
      dialogue: String(s.dialogue || ''),
      emotion: String(s.emotion || ''),
      visual: String(s.visual || ''),
    })),
  }
}

async function generateOnce(model, topic, age, attempt) {
  const userPrompt =
    attempt === 1
      ? `Reader age: ${age}
${ageGuidance(age)}

Topic / prompt: ${topic}

Write a proper story personalized for a ${age}-year-old about this topic, with a lesson learned, then a scene-by-scene breakdown of that exact story. Return strict valid JSON only.`
      : `Reader age: ${age}
${ageGuidance(age)}

Topic / prompt: ${topic}

Previous output had invalid JSON. Try again with shorter dialogue and carefully escaped quotes. Keep it personalized for age ${age}. Return strict valid JSON only.`

  const result = await model.generateContent([
    { text: SYSTEM_PROMPT },
    { text: userPrompt },
  ])
  const parsed = validateStory(extractJson(result.response.text()))
  return { ...parsed, age }
}

app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Roch API</title>
  <meta http-equiv="refresh" content="0;url=http://localhost:5173/" />
  <style>
    body { font-family: system-ui, sans-serif; background:#12100e; color:#f3ebe0; padding:2rem; }
    a { color:#e8c47c; }
  </style>
</head>
<body>
  <p>This is the API server.</p>
  <p>Open the website at <a href="http://localhost:5173/">http://localhost:5173/</a></p>
</body>
</html>`)
})

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    modelConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
  })
})

app.post('/api/generate', async (req, res) => {
  try {
    const topic = String(req.body?.topic || '').trim()
    const age = parseAge(req.body?.age)
    if (!topic) {
      return res.status(400).json({ error: 'Please provide a topic or prompt.' })
    }
    if (topic.length > 500) {
      return res.status(400).json({ error: 'Topic is too long (max 500 characters).' })
    }
    if (age === null) {
      return res.status(400).json({
        error: 'Please provide a valid age between 4 and 100.',
      })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return res.status(503).json({
        error:
          'Missing GEMINI_API_KEY. Add it to a .env file in the project root. Get a free key at https://aistudio.google.com/apikey',
      })
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      },
    })

    let parsed
    try {
      parsed = await generateOnce(model, topic, age, 1)
    } catch (firstErr) {
      console.warn('First generate failed, retrying once:', firstErr.message)
      parsed = await generateOnce(model, topic, age, 2)
    }
    res.json(parsed)
  } catch (err) {
    console.error(err)
    let message = err?.message || 'Failed to generate story'
    if (err?.status === 429 || /quota|rate.?limit/i.test(message)) {
      message =
        'Gemini quota exceeded for this model/key. Wait a minute, or set GEMINI_MODEL=gemini-flash-latest in .env, or create a new key at https://aistudio.google.com/apikey'
    } else if (err?.message?.includes('API_KEY') || err?.status === 400) {
      message = 'Gemini rejected the request. Check your API key and model name.'
    } else if (/JSON|Unexpected|Expected/i.test(message)) {
      message = 'The model returned a broken story format. Please try again.'
    }
    res.status(500).json({ error: message })
  }
})

app.listen(PORT, () => {
  console.log(`Story API listening on http://localhost:${PORT}`)
})
