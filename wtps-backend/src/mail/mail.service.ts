import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(MailService.name);

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
      port: parseInt(process.env.SMTP_PORT || '2525', 10),
      secure: parseInt(process.env.SMTP_PORT || '2525', 10) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async sendOtpEmail(to: string, otp: string): Promise<void> {
    const mailOptions = {
      from: '"WTPS Portal" <noreply@wtps.com>',
      to,
      subject: 'Your WTPS Portal Verification Code',
      text: `Your verification code is: ${otp}. It will expire in 15 minutes.`,
      html: `<p>Your verification code is: <strong>${otp}</strong></p><p>It will expire in 15 minutes.</p>`,
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      this.logger.log(`OTP email sent to ${to}`);
      console.log(`[MAILER SUCCESS] OTP successfully dispatched to ${to}. Message ID: ${info.messageId}`);
    } catch (error) {
      this.logger.error(`Error sending OTP email to ${to}:`, error);
      console.error(`[MAILER ERROR] Failed to send OTP email to ${to}. SMTP Error details:`, error);
      throw new BadRequestException('Failed to send OTP email. Please try again later.');
    }
  }

  async sendPasswordResetOtpEmail(to: string, otp: string): Promise<void> {
    const mailOptions = {
      from: '"WTPS Portal" <noreply@wtps.com>',
      to,
      subject: 'Password Reset Verification Code',
      text: `Your password reset code is: ${otp}. It will expire in 15 minutes. If you did not request this, please ignore this email.`,
      html: `<p>Your password reset code is: <strong>${otp}</strong></p><p>It will expire in 15 minutes. If you did not request this, please ignore this email.</p>`,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Password reset OTP email sent to ${to}`);
    } catch (error) {
      this.logger.error(`Error sending password reset OTP email to ${to}:`, error);
      throw new BadRequestException('Failed to send password reset OTP email. Please try again later.');
    }
  }
}
