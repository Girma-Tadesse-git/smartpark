<?php

namespace App\Events;

use App\Models\Reservation;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ReservationExpired implements ShouldBroadcastNow
{
    use InteractsWithSockets, SerializesModels;

    public $reservation;
    public $agentId;
    public $agentEmail;

    /**
     * Create a new event instance.
     *
     * @param Reservation $reservation
     */
    public function __construct(Reservation $reservation)
    {
        $this->reservation = $reservation;
        
        // Get the agent information through the slot -> parking_slot -> agent chain
        $this->getAgentInfo();
        
        // Log the event creation for debugging
        Log::info('ReservationExpired event created', [
            'reservation_id' => $reservation->id,
            'plate_number' => $reservation->plate_number,
            'slot_id' => $reservation->slot_id,
            'status' => $reservation->status,
            'agent_id' => $this->agentId,
            'agent_email' => $this->agentEmail
        ]);
    }

    /**
     * Get agent information from the reservation slot
     */
    private function getAgentInfo()
    {
        try {
            // Load the slot with its parking slot and agent
            $slot = $this->reservation->slot()->with('parkingSlot.agent')->first();
            
            if ($slot && $slot->parkingSlot && $slot->parkingSlot->agent) {
                $this->agentId = $slot->parkingSlot->agent->id;
                $this->agentEmail = $slot->parkingSlot->agent->email;
            } else {
                Log::warning('Could not find agent for reservation', [
                    'reservation_id' => $this->reservation->id,
                    'slot_id' => $this->reservation->slot_id
                ]);
                $this->agentId = null;
                $this->agentEmail = null;
            }
        } catch (\Exception $e) {
            Log::error('Error getting agent info for reservation expiration', [
                'reservation_id' => $this->reservation->id,
                'error' => $e->getMessage()
            ]);
            $this->agentId = null;
            $this->agentEmail = null;
        }
    }

    /**
     * The channels the event should broadcast on.
     * Only broadcasts to the specific agent's channel, not to general channel.
     *
     * @return Channel|array
     */
    public function broadcastOn()
    {
        // Only broadcast to the specific agent's channel
        if ($this->agentId) {
            Log::info('Broadcasting ONLY to agent channel', [
                'agent_id' => $this->agentId,
                'agent_email' => $this->agentEmail,
                'channel' => 'agent.' . $this->agentId,
                'message' => 'Agent-specific broadcast only'
            ]);
            
            return new Channel('agent.' . $this->agentId);
        }
        
        // If no agent found, don't broadcast at all
        Log::warning('No agent found for reservation - skipping broadcast', [
            'reservation_id' => $this->reservation->id,
            'slot_id' => $this->reservation->slot_id
        ]);
        
        return [];
    }

    /**
     * The event name to broadcast as.
     *
     * @return string
     */
    public function broadcastAs(): string
    {
        return 'reservation.expired';
    }

    /**
     * Get the data to broadcast.
     *
     * @return array
     */
    public function broadcastWith(): array
    {
        $data = [
            'reservation' => [
                'id' => $this->reservation->id,
                'plate_number' => $this->reservation->plate_number,
                'slot_id' => $this->reservation->slot_id,
                'status' => $this->reservation->status,
                'reserved_at' => $this->reservation->reserved_at,
                'expires_at' => $this->reservation->expires_at,
                'updated_at' => $this->reservation->updated_at,
            ],
            'agent' => [
                'id' => $this->agentId,
                'email' => $this->agentEmail
            ],
            'timestamp' => now()->toISOString(),
            'message' => 'Reservation has expired in YOUR parking area',
            'private' => true, // Indicates this is private to the agent
            'broadcast_type' => 'agent_only'
        ];

        // Log the broadcast data for debugging
        Log::info('ReservationExpired broadcasting ONLY to agent', [
            'agent_id' => $this->agentId,
            'agent_email' => $this->agentEmail,
            'reservation_id' => $this->reservation->id,
            'broadcast_type' => 'agent_only'
        ]);
        
        return $data;
    }
}
