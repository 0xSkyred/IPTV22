jest.mock('uuid', () => ({ v4: jest.fn() }));

let VideoProcessorClass;
let uuidv4;

beforeEach(() => {
  jest.resetModules();
  uuidv4 = require('uuid').v4;
  // Re-require to get a fresh instance each test
  jest.isolateModules(() => {
    VideoProcessorClass = require('../../services/videoProcessor');
  });
});

describe('VideoProcessor', () => {
  describe('constructor', () => {
    it('should initialise with an empty jobs map', () => {
      const processor = require('../../services/videoProcessor');
      expect(processor.jobs).toBeInstanceOf(Map);
    });
  });

  describe('addToQueue', () => {
    it('should create a job with processing status and return its id', () => {
      const processor = require('../../services/videoProcessor');
      uuidv4.mockReturnValue('test-job-id-1');

      const jobId = processor.addToQueue({ streamUrl: 'http://example.com/video.m3u8', features: ['dubbing'] });

      expect(jobId).toBe('test-job-id-1');
      const job = processor.jobs.get('test-job-id-1');
      expect(job).toBeDefined();
      expect(job.status).toBe('processing');
      expect(job.progress).toBeGreaterThanOrEqual(0);
      expect(job.streamUrl).toBe('http://example.com/video.m3u8');
    });

    it('should generate unique ids for multiple jobs', () => {
      const processor = require('../../services/videoProcessor');
      uuidv4.mockReturnValueOnce('id-a').mockReturnValueOnce('id-b');

      const a = processor.addToQueue({ streamUrl: 'a.m3u8' });
      const b = processor.addToQueue({ streamUrl: 'b.m3u8' });

      expect(a).toBe('id-a');
      expect(b).toBe('id-b');
      expect(processor.jobs.size).toBe(2);
    });
  });

  describe('getJobStatus', () => {
    it('should return undefined for an unknown job id', () => {
      const processor = require('../../services/videoProcessor');
      expect(processor.getJobStatus('nonexistent')).toBeUndefined();
    });

    it('should return the job object for a known job', () => {
      const processor = require('../../services/videoProcessor');
      uuidv4.mockReturnValue('known-id');

      processor.addToQueue({ streamUrl: 'test.m3u8' });

      const status = processor.getJobStatus('known-id');
      expect(status).toBeDefined();
      expect(status.streamUrl).toBe('test.m3u8');
    });
  });

  describe('startPipeline', () => {
    it('should complete a job with progress 100 and a result URL', async () => {
      const processor = require('../../services/videoProcessor');
      // Override sleep to be instant
      processor.sleep = () => Promise.resolve();
      uuidv4.mockReturnValue('pipeline-job');

      processor.addToQueue({ streamUrl: 'v.m3u8' });
      // Wait for the pipeline to finish (sleep is instant)
      await processor.startPipeline('pipeline-job');

      const job = processor.getJobStatus('pipeline-job');
      expect(job.status).toBe('completed');
      expect(job.progress).toBe(100);
      expect(job.resultUrl).toContain('pipeline-job');
    });

    it('should mark a job as failed when an error occurs', async () => {
      const processor = require('../../services/videoProcessor');
      // Make sleep throw on first call to simulate a failure
      processor.sleep = () => Promise.reject(new Error('simulated failure'));
      uuidv4.mockReturnValue('fail-job');

      processor.addToQueue({ streamUrl: 'fail.m3u8' });
      await processor.startPipeline('fail-job');

      const job = processor.getJobStatus('fail-job');
      expect(job.status).toBe('failed');
      expect(job.error).toBe('simulated failure');
    });
  });

  describe('sleep', () => {
    it('should resolve after the given delay', async () => {
      const processor = require('../../services/videoProcessor');
      jest.useFakeTimers();

      const promise = processor.sleep(1000);
      jest.advanceTimersByTime(1000);
      await expect(promise).resolves.toBeUndefined();

      jest.useRealTimers();
    });
  });
});
