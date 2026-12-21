import { env } from '../../config/env';
import type { SmsService } from './sms.service';
import { developmentSmsService } from './development-sms.service';
import { twilioSmsService } from './twilio-sms.service';

export const getSmsService = (): SmsService => {
  if (env.sms.provider === 'twilio') {
    return twilioSmsService;
  }

  return developmentSmsService;
};
