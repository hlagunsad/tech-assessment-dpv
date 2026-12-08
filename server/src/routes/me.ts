import { Router } from 'express'

/** GET /me: who is signed in, for the top bar and for showing or hiding admin controls. */
export const meRouter = Router()

meRouter.get('/me', (req, res) => {
  res.json({ email: req.user!.email, role: req.user!.role })
})
