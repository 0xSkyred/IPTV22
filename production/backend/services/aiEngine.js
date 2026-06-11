const { Queue, Worker } = require('bullmq');
const { spawn } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');
const s3 = require('./s3'); // Client S3/Minio
const { updateJobProgress, updateJobStatus } = require('./jobUpdater');

// Configuração da Fila no Redis
const dubbingQueue = new Queue('dubbing-queue', { connection: { host: 'redis', port: 6379 } });

/**
 * Worker para processar os Jobs de Dublagem
 */
const dubbingWorker = new Worker('dubbing-queue', async job => {
  const { jobId, videoUrl, targetLang, userId } = job.data;
  const tempDir = path.join(__dirname, '../temp', jobId);
  
  try {
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    
    // 1. ATUALIZAR STATUS NO BANCO
    await updateJobStatus(jobId, { status: 'processing', progress: 10 });

    // 2. EXTRAIR ÁUDIO ORIGINAL (FFMPEG REAL)
    const audioPath = path.join(tempDir, 'original.wav');
    await new Promise((resolve, reject) => {
      ffmpeg(videoUrl)
        .outputOptions('-vn', '-acodec pcm_s16le', '-ar 16000', '-ac 1')
        .save(audioPath)
        .on('end', resolve)
        .on('error', reject);
    });
    await updateJobProgress(jobId, 30);

    // 3. TRANSCRIÇÃO COM FASTER-WHISPER (GPU)
    console.log(`[AI] Iniciando Whisper para o job ${jobId}`);
    const transcriptionPath = path.join(tempDir, 'transcript.json');
    await runPythonScript('whisper_proc.py', [audioPath, transcriptionPath]);
    await updateJobProgress(jobId, 60);

    // 4. GERAÇÃO DE TTS (EX: ELEVENLABS OU COQUI)
    const dubbedAudioPath = path.join(tempDir, 'dubbed.mp3');
    await generateTTS(transcriptionPath, dubbedAudioPath, targetLang);
    await updateJobProgress(jobId, 80);

    // 5. REMUX & UPLOAD PARA S3
    const finalUrl = await s3.uploadFile(dubbedAudioPath, `dubs/${jobId}.mp3`);
    
    // 6. FINALIZAR NO BANCO
    await updateJobStatus(jobId, { status: 'completed', progress: 100, s3OutputUrl: finalUrl });

    // Limpar arquivos temporários
    fs.rmSync(tempDir, { recursive: true, force: true });
    
    return { success: true, url: finalUrl };

  } catch (error) {
    console.error(`[AI ERROR] Job ${jobId} falhou:`, error.message);
    await updateJobStatus(jobId, { status: 'failed', errorMessage: error.message });
    throw error;
  }
}, { connection: { host: 'redis', port: 6379 } });

/**
 * Helper para rodar scripts Python (Faster Whisper)
 */
function runPythonScript(scriptName, args) {
  return new Promise((resolve, reject) => {
    const py = spawn('python3', [path.join(__dirname, scriptName), ...args]);
    py.on('close', (code) => code === 0 ? resolve() : reject(new Error('Python script failed')));
  });
}

/**
 * Gerador de TTS (Implementação Real ou API)
 */
async function generateTTS(transcriptJson, outputPath, lang) {
  // Aqui entraria a integração com ElevenLabs ou Coqui TTS
  // Para produção, recomenda-se uma instância local de Coqui para zero custo de API
  console.log(`[TTS] Gerando áudio para idioma: ${lang}`);
  return new Promise(resolve => setTimeout(resolve, 2000));
}

module.exports = { dubbingQueue };
