import { VertexAI } from '@google-cloud/vertexai';
import ytdl from 'ytdl-core';

async function getAudioBuffer(url) {
  const audioStream = ytdl(url, { filter: 'audioonly' });
  const chunks = [];
  for await (const chunk of audioStream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function summarizeVideo(videoUrl, prompt) {
  if (!process.env.PROJECT_ID || !process.env.LOCATION) {
    const error = new Error('PROJECT_ID and LOCATION must be configured to use Vertex AI.');
    error.statusCode = 503;
    throw error;
  }

  if (!ytdl.validateURL(videoUrl)) {
    const error = new Error('Invalid YouTube URL.');
    error.statusCode = 400;
    throw error;
  }

  try {
    const audioBuffer = await getAudioBuffer(videoUrl);
    const vertexAI = new VertexAI({
      project: process.env.PROJECT_ID,
      location: process.env.LOCATION,
    });
    const model = vertexAI.getGenerativeModel({
      model: 'gemini-1.5-flash-001',
      generationConfig: {
        maxOutputTokens: 8192,
        temperature: 1,
        topP: 0.95,
      },
    });
    const result = await model.generateContent({
      contents: [{
        role: 'user',
        parts: [
          { inlineData: { data: audioBuffer.toString('base64'), mimeType: 'audio/mp4' } },
          { text: prompt },
        ],
      }],
    });
    return result.response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } catch (error) {
    console.error('Error summarizing video:', error);
    throw new Error('Failed to summarize video. Check backend logs for details.');
  }
}

export default summarizeVideo;
