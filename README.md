# Roch

Give a topic. Get a coherent short story with a real lesson, plus a scene-by-scene breakdown — powered by Google Gemini (pretrained).

## Setup

1. Copy the env file and add your API key:

```bash
cp .env.example .env
```

Get a free key: [Google AI Studio](https://aistudio.google.com/apikey)

2. Put the key in `.env`:

```
GEMINI_API_KEY=your_key_here
```

3. Install (if needed) and run:

```bash
npm install
npm run dev
```

- Web UI: http://localhost:5173  
- API: http://localhost:3001  

## What you get

For each prompt the model returns:

- **Title** and short synopsis  
- **Full story** (beginning → middle → end, cause-and-effect)  
- **Lesson** earned by the plot  
- **Scene breakdown** (setting, action, dialogue, emotion, visual note)

## Scripts

| Command        | Purpose                          |
|----------------|----------------------------------|
| `npm run dev`  | API + Vite together              |
| `npm run client` | Frontend only                  |
| `npm run server` | API only                       |
| `npm run build`  | Production frontend build      |
