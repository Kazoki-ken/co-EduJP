import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../middleware/auth.middleware';
import {
  getAuthors,
  getProfile,
  getTopicWords,
} from '../controllers/community.controller';
import { blockUser, listBlocked, unblockUser } from '../services/block.service';

const router = Router();

// ─── Blocking (Apple 1.2) ─────────────────────────────────────────────────────
// Declared before router.use(optionalAuth) so these always require a sign-in.

/** GET /api/community/blocks — learners I have blocked */
router.get('/blocks', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json(await listBlocked(req.user!.id));
});

/** POST /api/community/users/:username/block — hide this learner from me */
router.post('/users/:username/block', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json(await blockUser(req.user!.id, req.params.username));
});

/** DELETE /api/community/users/:username/block — show them again */
router.delete('/users/:username/block', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json(await unblockUser(req.user!.id, req.params.username));
});

/**
 * Browsing other learners' shared books and topics.
 *
 * optionalAuth rather than authenticate: anyone may look, but signing in adds
 * the `isSaved` flags so the save buttons reflect the viewer's own library,
 * and hides the learners the viewer blocked.
 */
router.use(optionalAuth);

/** GET /api/community/users?search=&page=&limit= — learners who share material */
router.get('/users', getAuthors);

/** GET /api/community/users/:username — profile + their public books/topics */
router.get('/users/:username', getProfile);

/** GET /api/community/topics/:id/words — preview a public topic's words */
router.get('/topics/:id/words', getTopicWords);

export default router;
