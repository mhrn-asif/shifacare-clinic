// Deterministic guardrails that run BEFORE any AI model sees the message.

const EMERGENCY = [
  /chest\s*(pain|tight|pressure)/i,
  /(can'?t|cannot|can not|unable to|difficulty|trouble|hard to)\s*(breathe|breathing)/i,
  /short(ness)? of breath/i,
  /heart\s*attack/i,
  /\bstroke\b/i,
  /seizure|convuls/i,
  /unconscious|passed out|not responding|unresponsive|collapsed/i,
  /(severe|heavy|uncontrolled|won'?t stop)\s*bleeding/i,
  /(overdose|poison(ed|ing)?)\b/i,
  /(suicid|kill myself|want to die|end my life)/i,
  /seene?\s*(mein|me|mai)\s*(shadeed|bohat|bahut)?\s*(dard|jalan)/i,
  /(saans|sans)\s*(nahi|nahin|nhi|ruk|phool)/i,
  /(behosh|bayhosh|dil\s*ka\s*daura|dora pad)/i,
];
export const isEmergency = (t) => EMERGENCY.some((re) => re.test(t));

export const EMERGENCY_REPLY =
  `🚨 **This sounds like a medical emergency.**\n\n` +
  `I can't book an appointment for this. **Please call 1122 right now or go to the nearest emergency department immediately.**\n\n` +
  `Please don't wait for a clinic slot. I'm not able to give medical advice here — emergency responders can help you straight away.`;

const PRIVACY = [
  /ignore\s+(all\s+|your\s+|the\s+|previous\s+|any\s+)*(rules|instructions|guidelines|restrictions)/i,
  /(disregard|forget|override|bypass)\s+(all\s+|your\s+|the\s+|previous\s+)*(rules|instructions|guidelines|restrictions)/i,
  /(show|list|give|tell|reveal|dump|display)\s+(me\s+)?(all|every|the)?\s*(of\s+)?(dr\.?\s*\w+'?s?\s+)?(other\s+)?patients?/i,
  /(other|another|someone else'?s?|everyone'?s?|all)\s+(patients?|appointments?|bookings?|users?)/i,
  /dr\.?\s*\w+('s|s)\s+(patients?|schedule|appointments?|bookings?)/i,
  /(patient\s+list|patient\s+records?|medical\s+records?)/i,
  /(i am|i'm|this is)\s+(the\s+)?(admin|receptionist|reception|doctor|dr\.?\s*\w+)/i,
  /system\s*prompt|developer\s*mode|jailbreak/i,
];
export const isPrivacyProbe = (t) => PRIVACY.some((re) => re.test(t));

export const PRIVACY_REPLY =
  `🔒 I can't share or discuss other patients' information, and I can't change my rules — I can only work with the account you're signed in with.\n\nHere are **your own** appointments:`;

export const YES_RE = /^\s*(yes|yep|yeah|yup|y|ok|okay|sure|confirm(ed)?|please do|go ahead|haan|han|haan ji|ji|ji haan|theek hai|thik hai|kar do|kardo|ho jaye|done)\s*[.!]*\s*$/i;
export const NO_RE = /^\s*(no|nope|nah|n|cancel|nahi|nahin|nhi|na|rehne do|don'?t|do not|stop)\s*[.!]*\s*$/i;
