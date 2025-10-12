from http.server import BaseHTTPRequestHandler
import json
import asyncio
from livekit import api
import os

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            # Parse request body
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data.decode('utf-8'))
            
            phone_number = data.get('phoneNumber', '+9203028673105')
            room_name = data.get('roomName', 'medvoice-call')
            
            print(f"📞 Initiating call to {phone_number} in room {room_name}")
            
            # Run the async call function
            result = asyncio.run(self.make_outbound_call(phone_number, room_name))
            
            # Send success response
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            
            response = {
                'success': True,
                'message': 'Call initiated successfully',
                'phoneNumber': phone_number,
                'roomName': room_name,
                'participantId': result.get('participant_id'),
                'participantIdentity': result.get('participant_identity')
            }
            
            self.wfile.write(json.dumps(response).encode('utf-8'))
            
        except Exception as e:
            print(f"❌ Error: {e}")
            
            # Send error response
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            
            error_response = {
                'success': False,
                'error': 'Failed to initiate call',
                'details': str(e)
            }
            
            self.wfile.write(json.dumps(error_response).encode('utf-8'))
    
    async def make_outbound_call(self, phone_number: str, room_name: str):
        """Make an outbound SIP call through LiveKit"""
        
        # LiveKit configuration
        LIVEKIT_URL = "wss://inno-kfvynjkc.livekit.cloud"
        LIVEKIT_API_KEY = "APIFmF4cRoAg974"
        LIVEKIT_API_SECRET = "Sz39TxV6Oz8eIMxogev1m8e9KRUySoFfuRaecQ7hCkPE"
        TRUNK_ID = "ST_tp6X2HwafM4B"
        
        # Create LiveKit API client
        lk_api = api.LiveKitAPI(
            url=LIVEKIT_URL,
            api_key=LIVEKIT_API_KEY,
            api_secret=LIVEKIT_API_SECRET
        )
        
        try:
            # Create SIP participant (outbound call)
            sip_participant_info = await lk_api.sip.create_sip_participant(
                api.CreateSIPParticipantRequest(
                    sip_trunk_id=TRUNK_ID,
                    sip_call_to=phone_number,
                    room_name=room_name,
                    participant_identity=f"phone-{phone_number.replace('+', '')}",
                    participant_name=f"Phone {phone_number}",
                    participant_metadata="Outbound call from MedVoice",
                )
            )
            
            print(f"✅ Call initiated successfully!")
            print(f"   Participant SID: {sip_participant_info.participant_id}")
            print(f"   Room Name: {sip_participant_info.room_name}")
            
            return {
                'participant_id': sip_participant_info.participant_id,
                'participant_identity': sip_participant_info.participant_identity,
                'room_name': sip_participant_info.room_name
            }
            
        except Exception as e:
            print(f"❌ Error making call: {e}")
            raise
        finally:
            await lk_api.aclose()
