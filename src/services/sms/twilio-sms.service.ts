import twilio from 'twilio';

import { env } from '../../config/env';
import { AppError } from '../../errors/app-error';
import type { SendOtpMessageParams, SmsService } from './sms.service';

class TwilioSmsService implements SmsService {
  private readonly client = twilio(env.sms.twilioAccountSid, env.sms.twilioAuthToken);

  async sendOtpMessage(params: SendOtpMessageParams): Promise<void> {
    try {
      const messageBody = `PickDoctor verification code: ${params.otp}. Expires in 5 minutes.`;

      await this.client.messages.create({
        to: params.phoneNumber,
        body: messageBody,
        ...(env.sms.twilioMessagingServiceSid
          ? { messagingServiceSid: env.sms.twilioMessagingServiceSid }
          : { from: env.sms.twilioFromNumber }),
      });
    } catch {
      throw new AppError(502, 'SMS_DELIVERY_FAILED', 'Unable to send OTP SMS right now. Please try again.');
    }
  }
}

export const twilioSmsService: SmsService = new TwilioSmsService();
