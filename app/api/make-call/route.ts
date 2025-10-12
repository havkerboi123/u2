import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const { phoneNumber, roomName } = await req.json();
    const targetPhone = phoneNumber || '+9203028673105';
    const room = roomName || 'medvoice-call';

    console.log(`📞 Initiating call to ${targetPhone} in room ${room}`);

    // Get credentials from environment variables
    const LIVEKIT_URL = process.env.LIVEKIT_URL || 'wss://inno-kfvynjkc.livekit.cloud';
    const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
    const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;
    const TRUNK_ID = process.env.TRUNK_ID;

    if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET || !TRUNK_ID) {
      throw new Error('Missing LiveKit configuration');
    }

    // Use the URL domain directly for REST API
    const urlDomain = LIVEKIT_URL.replace('wss://', '').replace('ws://', '');
    const apiUrl = `https://${urlDomain}/api/sip/participant`;

    console.log(`Calling: ${apiUrl}`);

    const requestBody = {
      sip_trunk_id: TRUNK_ID,
      sip_call_to: targetPhone,
      room_name: room,
      participant_identity: `phone-${targetPhone.replace('+', '')}`,
      participant_name: `Phone ${targetPhone}`,
      participant_metadata: 'Outbound call from MedVoice',
    };

    // Create simple JWT token
    const header = { alg: 'HS256', typ: 'JWT' };
    const payload = { 
      iss: LIVEKIT_API_KEY,
      sub: LIVEKIT_API_KEY,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600
    };

    const base64url = (str: string) =>
      Buffer.from(str)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

    const headerB64 = base64url(JSON.stringify(header));
    const payloadB64 = base64url(JSON.stringify(payload));
    const message = `${headerB64}.${payloadB64}`;
    const signature = crypto
      .createHmac('sha256', LIVEKIT_API_SECRET)
      .update(message)
      .digest('base64url');
    const token = `${message}.${signature}`;

    // Call LiveKit API to create SIP participant
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(requestBody),
    });

    console.log(`Response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`LiveKit error: ${response.status} ${errorText}`);
      throw new Error(`LiveKit API error: ${response.status} ${errorText}`);
    }

    const responseText = await response.text();
    console.log(`Response text: ${responseText}`);

    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      // Response is just text (e.g., "OK"), not JSON
      data = {};
    }

    console.log('✅ Call initiated successfully!');

    return NextResponse.json({
      success: true,
      message: 'Call initiated successfully',
      phoneNumber: targetPhone,
      roomName: room,
      participantId: data.participant_id,
      participantIdentity: data.participant_identity,
    });
  } catch (error: any) {
    console.error('❌ API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    );
  }
}