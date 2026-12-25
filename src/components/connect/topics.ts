// What people write to Nafi about. Each topic is a stamp, a subject line, and
// a few openings written in the visitor's voice.
export type TopicId = 'diligence' | 'allocators' | 'software' | 'note' | 'cricket' | 'hello';

export interface Topic {
  id: TopicId;
  label: string;
  subject: string;
  starters: string[];
}

export const topics: Topic[] = [
  {
    id: 'diligence',
    label: 'Due diligence',
    subject: 'A due diligence question',
    starters: ['The part of our diligence that takes longest is ', 'How do other teams handle ']
  },
  {
    id: 'allocators',
    label: 'Allocator workflows',
    subject: 'A question about allocator workflows',
    starters: ['Right now our manager reviews work like this: ', 'We keep re-entering the same data in ']
  },
  {
    id: 'software',
    label: 'Adopting software',
    subject: 'Getting a team to use its software',
    starters: ['We bought a tool that nobody opens. It is ', 'Our team is choosing between ']
  },
  {
    id: 'note',
    label: 'A Field Note',
    subject: 'About a Field Note',
    starters: ['The part that stayed with me was ', 'I think you missed ']
  },
  {
    id: 'cricket',
    label: 'Cricket',
    subject: 'Cricket',
    starters: ['We need an all-rounder on ', 'The best finish I ever saw was ']
  },
  {
    id: 'hello',
    label: 'Just hello',
    subject: 'Hello',
    starters: ['We met at ', 'I found your site through ']
  }
];
