/**
 * Video Processor Service
 * Handles the heavy lifting of Whisper transcription and TTS remuxing.
 */
const { v4: uuidv4 } = require('uuid');

class VideoProcessor {
  constructor() {
    this.jobs = new Map();
  }

  addToQueue(data) {
    const jobId = uuidv4();
    this.jobs.set(jobId, { status: 'processing', progress: 0, ...data });

    // Simulate async pipeline: Extract -> Whisper -> TTS -> Remux
    this.startPipeline(jobId);

    return jobId;
  }

  async startPipeline(jobId) {
    const job = this.jobs.get(jobId);
    
    if (!job) {
      console.error(`[VideoProcessor] startPipeline called with unknown jobId: ${jobId}`);
      return;
    }

    try {
      // 1. Audio Extraction (Mocking FFMpeg)
      job.progress = 25;
      await this.sleep(2000);

      // 2. Transcription (Mocking Whisper v3 local)
      // Costs are optimized by running locally vs API
      job.progress = 50;
      await this.sleep(3000);

      // 3. Translation & TTS (Mocking Voice Generation)
      job.progress = 75;
      await this.sleep(2000);

      // 4. Final Remuxing
      job.status = 'completed';
      job.progress = 100;
      job.resultUrl = 'https://cdn.example.com/processed/' + jobId + '/index.m3u8';
      
      console.log(`[VideoProcessor] Job ${jobId} finished successfully.`);
    } catch (err) {
      console.error(`[VideoProcessor] Job ${jobId} failed:`, err.message, err.stack);
      job.status = 'failed';
      job.error = err.message;
    }
  }

  sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
  
  getJobStatus(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      return null;
    }
    return job;
  }
}

module.exports = new VideoProcessor();
