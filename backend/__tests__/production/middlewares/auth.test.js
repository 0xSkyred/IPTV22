/**
 * Tests for production/backend/middlewares/auth.js
 * JWT authentication middleware with DB-backed user/subscription checks.
 */

// The production auth middleware requires '../services/db' relative to its own location.
// We mock that resolved path via moduleNameMapper in jest config or manual mock.
// Since the middleware does: require('../services/db'), jest resolves it relative to middleware file.
// We need to mock the module that the middleware will resolve to.

jest.mock('../../../../production/backend/services/db', () => ({
  query: jest.fn(),
}), { virtual: true });

jest.mock('jsonwebtoken', () => ({
  verify: jest.fn(),
}), { virtual: true });

const jwtMock = require('jsonwebtoken');
const db = require('../../../../production/backend/services/db');

let authMiddleware;
beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret';
  authMiddleware = require('../../../../production/backend/middlewares/auth');
});

function mockReq(overrides = {}) {
  return {
    headers: {},
    path: '/api/stream/process',
    ...overrides,
  };
}

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Production Auth Middleware (JWT)', () => {
  afterEach(() => jest.clearAllMocks());

  it('should return 401 when no authorization header is present', async () => {
    const req = mockReq();
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 401 when the token is invalid', async () => {
    jwtMock.verify.mockImplementation(() => { throw new Error('invalid token'); });

    const req = mockReq({ headers: { authorization: 'Bearer bad-token' } });
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 401 when the user is not found in the database', async () => {
    jwtMock.verify.mockReturnValue({ userId: 'user-999' });
    db.query.mockResolvedValue({ rows: [] });

    const req = mockReq({ headers: { authorization: 'Bearer valid-token' } });
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('inválido') }));
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 403 when subscription is inactive for /process routes', async () => {
    jwtMock.verify.mockReturnValue({ userId: 'user-1' });
    db.query.mockResolvedValue({
      rows: [{ id: 'user-1', sub_status: 'past_due', current_quota_minutes: 0, max_quota_minutes: 600 }],
    });

    const req = mockReq({
      headers: { authorization: 'Bearer valid-token' },
      path: '/api/stream/process',
    });
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 403 when the user has exhausted their monthly quota', async () => {
    jwtMock.verify.mockReturnValue({ userId: 'user-1' });
    db.query.mockResolvedValue({
      rows: [{ id: 'user-1', sub_status: 'active', current_quota_minutes: 600, max_quota_minutes: 600 }],
    });

    const req = mockReq({
      headers: { authorization: 'Bearer valid-token' },
      path: '/api/other',
    });
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('should call next and attach user to request when everything is valid', async () => {
    const user = { id: 'user-1', sub_status: 'active', current_quota_minutes: 10, max_quota_minutes: 600 };
    jwtMock.verify.mockReturnValue({ userId: 'user-1' });
    db.query.mockResolvedValue({ rows: [user] });

    const req = mockReq({
      headers: { authorization: 'Bearer valid-token' },
      path: '/api/stream/process',
    });
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toEqual(user);
  });

  it('should allow non-process routes even with inactive subscription', async () => {
    const user = { id: 'user-1', sub_status: 'past_due', current_quota_minutes: 10, max_quota_minutes: 600 };
    jwtMock.verify.mockReturnValue({ userId: 'user-1' });
    db.query.mockResolvedValue({ rows: [user] });

    const req = mockReq({
      headers: { authorization: 'Bearer valid-token' },
      path: '/api/streams/list',
    });
    const res = mockRes();
    const next = jest.fn();

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});
