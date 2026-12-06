import { Router } from 'express';
import { config } from '../../config/index.js';
import { requestOrigin } from '../../lib/http.js';
import { authenticate } from '../../middleware/authenticate.js';
import { loginLimiter, passwordResetLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import * as invitationsService from '../users/invitations.service.js';
import * as authService from './auth.service.js';
import {
  acceptInvitationSchema,
  forgotPasswordSchema,
  loginSchema,
  oauthCallbackSchema,
  oauthStartSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas.js';
import * as oauthService from './oauth.service.js';

const OAUTH_COOKIE = 'll_oauth';
const OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.app.isHttps,
  signed: true,
  path: '/api/v1/auth/oauth',
  maxAge: 10 * 60 * 1000,
};

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), async (req, res) => {
  res.status(201).json(await authService.register(req.validated.body));
});

authRouter.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
  res.json(await authService.login(req.validated.body));
});

authRouter.post('/logout', authenticate, async (req, res) => {
  await authService.logout(req.user.id);
  res.status(204).end();
});

authRouter.post(
  '/password/forgot',
  passwordResetLimiter,
  validate(forgotPasswordSchema),
  async (req, res) => {
    await authService.requestPasswordReset(req.validated.body.email, {
      origin: requestOrigin(req),
    });
    res.status(202).json({ message: 'If an account exists for that email, we sent a reset link.' });
  },
);

authRouter.post(
  '/password/reset',
  passwordResetLimiter,
  validate(resetPasswordSchema),
  async (req, res) => {
    await authService.resetPassword(req.validated.body);
    res.status(204).end();
  },
);

authRouter.post('/invitations/accept', validate(acceptInvitationSchema), async (req, res) => {
  const { token } = req.query;
  res.status(201).json(await invitationsService.acceptInvitation(token, req.validated.body));
});

authRouter.get('/oauth/start', validate(oauthStartSchema), (req, res) => {
  const { url, transaction } = oauthService.createAuthorizationRequest(
    req.validated.query.returnTo,
  );
  res.cookie(OAUTH_COOKIE, transaction, OAUTH_COOKIE_OPTIONS);
  res.redirect(url);
});

authRouter.get('/oauth/callback', validate(oauthCallbackSchema), async (req, res) => {
  const { code, state } = req.validated.query;
  const { accessToken, returnTo } = await oauthService.completeAuthorization({
    code,
    state,
    transaction: req.signedCookies[OAUTH_COOKIE],
  });

  const { maxAge, ...clearOptions } = OAUTH_COOKIE_OPTIONS;
  res.clearCookie(OAUTH_COOKIE, clearOptions);
  res.redirect(`${returnTo}#access_token=${encodeURIComponent(accessToken)}`);
});
