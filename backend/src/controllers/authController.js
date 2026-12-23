import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { createUser, findUserByEmail } from '../services/storageService.js';

const signupSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(80),
});
const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});
const safeUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  avatar: u.avatar || '',
});
const makeToken = (u) =>
  jwt.sign({ sub: String(u._id), role: u.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
export async function signup(req, res) {
  const body = signupSchema.parse(req.body),
    email = body.email.toLowerCase();
  if (await findUserByEmail(email))
    return res.status(409).json({ error: 'Email is already registered.' });
  const user = await createUser({
    name: body.name,
    email,
    passwordHash: await bcrypt.hash(body.password, 12),
    role: email === env.adminEmail && env.adminEmail ? 'admin' : 'fan',
  });
  res.status(201).json({ token: makeToken(user), user: safeUser(user) });
}
export async function login(req, res) {
  const body = loginSchema.parse(req.body),
    user = await findUserByEmail(body.email.toLowerCase(), true);
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash || '')))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  res.json({ token: makeToken(user), user: safeUser(user) });
}
export async function me(req, res) {
  res.json({ user: req.user });
}
