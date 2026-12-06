import nodemailer from 'nodemailer';
import { config } from '../config/index.js';
import { logger } from './logger.js';
import { render } from './templates.js';

const transport = nodemailer.createTransport({
  host: config.mail.host,
  port: config.mail.port,
  secure: false,
});

export async function sendMail({ to, subject, template, context }) {
  const html = render(`emails/${template}`, { ...context, subject });
  const info = await transport.sendMail({ from: config.mail.from, to, subject, html });
  logger.info({ messageId: info.messageId, template }, 'Email sent');
}
