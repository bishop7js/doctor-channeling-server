import { env, isProduction } from '../../config/env';
import { AppError } from '../../errors/app-error';
import type { SendOtpMessageParams, SmsService } from './sms.service';

class DevelopmentSmsService implements SmsService {
  async sendOtpMessage(_params: SendOtpMessageParams): Promise<void> {
    if (isProduction || !env.auth.allowDevOtpResponse) {
      throw new AppError(500, 'SMS_PROVIDER_NOT_CONFIGURED', 'SMS provider is not configured for this environment.');
    }
  }
}

export const developmentSmsService: SmsService = new DevelopmentSmsService();
