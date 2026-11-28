import type { ImageSourcePropType } from 'react-native';
import type { ProviderProtocol } from '@/core/types';

export interface ProviderBrand {
  name: string;
  logo: ImageSourcePropType;
  color: string;
}

export const PROVIDER_BRANDS: Record<ProviderProtocol, ProviderBrand> = {
  nvidia: {
    name: 'NVIDIA',
    logo: require('../../assets/providers/nvidia.png'),
    color: '#76B900',
  },
  openai: {
    name: 'OpenAI',
    logo: require('../../assets/providers/openai.png'),
    color: '#10A37F',
  },
  anthropic: {
    name: 'Anthropic',
    logo: require('../../assets/providers/anthropic.png'),
    color: '#D97757',
  },
  openrouter: {
    name: 'OpenRouter',
    logo: require('../../assets/providers/openrouter.png'),
    color: '#111827',
  },
  'custom-openai': {
    name: 'Custom API',
    logo: require('../../assets/providers/custom.png'),
    color: '#3B6BD6',
  },
};

export function providerBrand(protocol: ProviderProtocol | string): ProviderBrand {
  return PROVIDER_BRANDS[protocol as ProviderProtocol] ?? PROVIDER_BRANDS['custom-openai'];
}
