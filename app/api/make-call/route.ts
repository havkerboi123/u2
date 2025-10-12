import { spawn } from 'child_process';
import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';

export async function POST(req: NextRequest) {
  try {
    const { phoneNumber, roomName } = await req.json();
    
    const targetPhone = phoneNumber || "+9203028673105";
    const room = roomName || "medvoice-call";
    
    console.log(`📞 Initiating call to ${targetPhone} in room ${room}`);
    
    // Create a temporary Python script
    const pythonCode = `
import asyncio
from livekit import api

LIVEKIT_URL = "wss://inno-kfvynjkc.livekit.cloud"
LIVEKIT_API_KEY = "APIFmF4cRoAg974"
LIVEKIT_API_SECRET = "Sz39TxV6Oz8eIMxogev1m8e9KRUySoFfuRaecQ7hCkPE"
TRUNK_ID = "ST_tp6X2HwafM4B"

async def make_call():
    lk_api = api.LiveKitAPI(
        url=LIVEKIT_URL,
        api_key=LIVEKIT_API_KEY,
        api_secret=LIVEKIT_API_SECRET
    )
    
    try:
        sip_participant_info = await lk_api.sip.create_sip_participant(
            api.CreateSIPParticipantRequest(
                sip_trunk_id=TRUNK_ID,
                sip_call_to="${targetPhone}",
                room_name="${room}",
                participant_identity="phone-${targetPhone.replace('+', '')}",
            )
        )
        
        print(f"✅ Call initiated: {sip_participant_info.participant_id}")
        return sip_participant_info
    finally:
        await lk_api.aclose()

asyncio.run(make_call())
`;
    
    const tempPath = path.join(process.cwd(), `temp_call_${Date.now()}.py`);
    fs.writeFileSync(tempPath, pythonCode);
    
    // Spawn Python process
    const pythonPath = path.join(process.cwd(), 'venv', 'bin', 'python3');
    const pythonProcess = spawn(pythonPath, [tempPath]);
    
    let output = '';
    let error = '';
    
    pythonProcess.stdout.on('data', (data) => {
      output += data.toString();
      console.log(data.toString());
    });
    
    pythonProcess.stderr.on('data', (data) => {
      error += data.toString();
      console.error(data.toString());
    });
    
    // Wait for completion
    const exitCode = await new Promise<number>((resolve) => {
      pythonProcess.on('close', (code) => {
        fs.unlinkSync(tempPath); // Clean up
        resolve(code || 0);
      });
    });
    
    if (exitCode === 0) {
      return NextResponse.json({ 
        success: true, 
        message: 'Call initiated successfully',
        phoneNumber: targetPhone,
        roomName: room
      });
    } else {
      throw new Error(error || 'Python process failed');
    }
    
  } catch (error: any) {
    console.error('❌ API error:', error);
    return NextResponse.json({ 
      success: false, 
      error: error.message
    }, { status: 500 });
  }
}