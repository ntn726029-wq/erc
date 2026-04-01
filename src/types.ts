export interface User {
    id: string;
    name: string;
    phone: string;
    membership_number: string;
    emergency_phone: string;
    email: string;
    governorate: string;
    status: 'pending' | 'approved';
    agreed_location_id?: string | null;
    location_update_frequency?: number; // in seconds
    channel_id: string | null;
    role: 'user' | 'admin';
    is_banned: number;
    personal_photo_url?: string;
    lat?: number;
    lng?: number;
    [key: string]: any;
}

export interface Channel {
    id: string;
    name: string;
    governorate: string;
    agoraAppId?: string;
    lat?: number;
    lng?: number;
    active_speaker?: string | null;
    location_update_frequency?: number; // in seconds
    is_closed?: boolean;
}

export interface Location {
    id: string;
    name: string;
    lat: number;
    lng: number;
    type: string;
}

export interface Message {
    id: string;
    from_user_id: string;
    to_user_id: string;
    content: string;
    sent_at: string;
}

export interface Post {
    id: string;
    user_id: string;
    user_name: string;
    user_image: string;
    content: string;
    image: string;
    created_at: string;
    status?: 'pending' | 'approved' | 'blocked';
    likes?: string[]; // Array of user IDs
    comments?: {
        id: string;
        user_id: string;
        user_name: string;
        content: string;
        created_at: string;
        is_blocked?: boolean;
    }[];
    original_post_id?: string; // For shared/re-posted items
    original_user_name?: string;
}

export interface SOSAlert {
    id: string;
    user_id: string;
    user_name: string;
    user_phone: string;
    channel_id: string;
    channel_name: string;
    lat: number;
    lng: number;
    cross_street: string;
    escape_route: string;
    status: 'active' | 'resolved';
    created_at: string;
}

export interface Notification {
    id: string;
    user_id: string;
    content: string;
    is_read: boolean;
    created_at: string;
    post_id?: string;
}
