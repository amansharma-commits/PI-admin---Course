/**
 * DEVELOPMENT FIXTURE - NOT PRODUCTION DATA.
 *
 * A tiny, clearly isolated location / taxonomy fixture used only when no API
 * base URL is configured (see `services/config.ts`). It exists so dependent
 * dropdown behaviour can be exercised before the lookups API is available.
 * Replace by configuring `VITE_API_BASE_URL` + `VITE_LOOKUPS_ENDPOINT`.
 */
import type { LocationOption } from '../../types/report';

interface MockLocation {
  id: string;
  name: string;
  districts: Array<{
    id: string;
    name: string;
    blocks: Array<{
      id: string;
      name: string;
      schools: LocationOption[];
    }>;
  }>;
}

export const MOCK_LOCATIONS: MockLocation[] = [
  {
    id: 'st-mp',
    name: 'Madhya Pradesh',
    districts: [
      {
        id: 'di-bhopal',
        name: 'Bhopal',
        blocks: [
          {
            id: 'bl-bhopal',
            name: 'Bhopal',
            schools: [
              { id: 'sc-mp-101', name: 'PMV School, Kolar Road' },
              { id: 'sc-mp-102', name: 'Government High School, Bairagarh' },
              { id: 'sc-mp-103', name: 'Nutan Primary School, Arera Colony' },
            ],
          },
          {
            id: 'bl-berasia',
            name: 'Berasia',
            schools: [
              { id: 'sc-mp-104', name: 'Government Middle School, Berasia' },
              { id: 'sc-mp-105', name: 'Shaskiya Primary School, Gunga' },
            ],
          },
        ],
      },
      {
        id: 'di-indore',
        name: 'Indore',
        blocks: [
          {
            id: 'bl-indore',
            name: 'Indore',
            schools: [
              { id: 'sc-mp-201', name: 'Government Excellence School, Vijay Nagar' },
              { id: 'sc-mp-202', name: 'Sarvodaya School, Rau' },
            ],
          },
          {
            id: 'bl-depalpur',
            name: 'Depalpur',
            schools: [
              { id: 'sc-mp-203', name: 'Government Primary School, Depalpur' },
              { id: 'sc-mp-204', name: 'Shaskiya Upper Primary School, Gautampura' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'st-rj',
    name: 'Rajasthan',
    districts: [
      {
        id: 'di-jaipur',
        name: 'Jaipur',
        blocks: [
          {
            id: 'bl-jaipur',
            name: 'Jaipur',
            schools: [
              { id: 'sc-rj-101', name: 'Government School, Amer' },
              { id: 'sc-rj-102', name: 'Government Upper Primary, Jhotwara' },
            ],
          },
          {
            id: 'bl-kaalwad',
            name: 'Kalyanpura',
            schools: [{ id: 'sc-rj-103', name: 'Government Primary School, Kalyanpura' }],
          },
        ],
      },
      {
        id: 'di-udaipur',
        name: 'Udaipur',
        blocks: [
          {
            id: 'bl-udaipur',
            name: 'Udaipur',
            schools: [
              { id: 'sc-rj-201', name: 'Government School, Gulab Bagh' },
              { id: 'sc-rj-202', name: 'Government Primary School, Hiran Magri' },
            ],
          },
        ],
      },
      {
        id: 'di-tonk',
        name: 'Tonk',
        blocks: [
          {
            id: 'bl-peepalu',
            name: 'Peepalu',
            schools: [
              { id: 'sc-rj-301', name: 'Govt. Primary School' },
              { id: 'sc-rj-302', name: 'Govt. Upper Primary' },
            ],
          },
          {
            id: 'bl-uniyara',
            name: 'Uniyara',
            schools: [{ id: 'sc-rj-303', name: 'Govt. Primary School, Uniyara' }],
          },
        ],
      },
    ],
  },
  {
    id: 'st-up',
    name: 'Uttar Pradesh',
    districts: [
      {
        id: 'di-lucknow',
        name: 'Lucknow',
        blocks: [
          {
            id: 'bl-lucknow',
            name: 'Lucknow',
            schools: [
              { id: 'sc-up-101', name: 'Government School, Aliganj' },
              { id: 'sc-up-102', name: 'Primary School, Gomti Nagar' },
            ],
          },
          {
            id: 'bl-malihabad',
            name: 'Malihabad',
            schools: [{ id: 'sc-up-103', name: 'Government Primary School, Malihabad' }],
          },
        ],
      },
      {
        id: 'di-kanpur',
        name: 'Kanpur Nagar',
        blocks: [
          {
            id: 'bl-kanpur',
            name: 'Kanpur',
            schools: [{ id: 'sc-up-201', name: 'Government School, Kidwai Nagar' }],
          },
        ],
      },
    ],
  },
];

export const MOCK_SCREENING_CATEGORIES: LocationOption[] = [
  { id: 'cat-development', name: 'Developmental Screening' },
  { id: 'cat-academic', name: 'Academic Readiness' },
  { id: 'cat-behavioural', name: 'Behavioural Screening' },
  { id: 'cat-regression', name: 'Regression Check' },
];

export const MOCK_DOMAINS: Array<{ id: string; name: string; subDomains: LocationOption[] }> = [
  {
    id: 'dom-cognitive',
    name: 'Cognitive',
    subDomains: [
      { id: 'sub-memory', name: 'Memory' },
      { id: 'sub-attention', name: 'Attention' },
      { id: 'sub-reasoning', name: 'Reasoning' },
      { id: 'sub-problem-solving', name: 'Problem Solving' },
    ],
  },
  {
    id: 'dom-language',
    name: 'Language & Communication',
    subDomains: [
      { id: 'sub-receptive', name: 'Receptive Language' },
      { id: 'sub-expressive', name: 'Expressive Language' },
      { id: 'sub-fluency', name: 'Fluency' },
    ],
  },
  {
    id: 'dom-motor',
    name: 'Motor Development',
    subDomains: [
      { id: 'sub-gross-motor', name: 'Gross Motor' },
      { id: 'sub-fine-motor', name: 'Fine Motor' },
    ],
  },
  {
    id: 'dom-social-emotional',
    name: 'Social & Emotional',
    subDomains: [
      { id: 'sub-self-regulation', name: 'Self Regulation' },
      { id: 'sub-peer-interaction', name: 'Peer Interaction' },
    ],
  },
  {
    id: 'dom-sensory',
    name: 'Vision & Hearing',
    subDomains: [
      { id: 'sub-vision', name: 'Vision' },
      { id: 'sub-hearing', name: 'Hearing' },
    ],
  },
];
