export type SendOtpMessageParams = {
  phoneNumber: string;
  otp: string;
  purpose: 'REGISTRATION';
};

export interface SmsService {
  sendOtpMessage(params: SendOtpMessageParams): Promise<void>;
}
