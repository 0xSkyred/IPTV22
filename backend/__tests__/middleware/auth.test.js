const authMiddleware = require('../../middleware/auth');

function mockReq(headers = {}) {
  return { headers };
}

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Auth & Quota Middleware', () => {
  it('should allow a known user with remaining quota', () => {
    const req = mockReq({ 'x-user-id': 'user_demo' });
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe('user_demo');
  });

  it('should default to user_demo when no x-user-id header is provided', () => {
    const req = mockReq();
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe('user_demo');
  });

  it('should reject an unknown user with 401', () => {
    const req = mockReq({ 'x-user-id': 'unknown_user' });
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Usuário não autorizado.' });
  });

  it('should not call next when user is unauthorized', () => {
    const req = mockReq({ 'x-user-id': 'nonexistent' });
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
  });
});
