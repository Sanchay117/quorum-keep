import type { createPChainClient } from "@avalanche-sdk/client";

type AvalancheChain = NonNullable<Parameters<typeof createPChainClient>[0]["chain"]>;

// Mirrors @avalanche-sdk/client chain definitions without importing its
// chains barrel (which re-exports removed `ekta` from newer `viem/chains`).
export const avalancheMainnet: AvalancheChain = {
  id: 43114,
  name: "Avalanche",
  nativeCurrency: { decimals: 18, name: "Avalanche", symbol: "AVAX" },
  rpcUrls: { default: { http: ["https://api.avax.network/ext/bc/C/rpc"] } },
  blockExplorers: {
    default: {
      name: "Avalanche Explorer",
      url: "https://subnets.avax.network",
      apiUrl: "https://api.avax.network",
    },
  },
  contracts: {
    multicall3: {
      address: "0xca11bde05977b3631167028862be2a173976ca11",
      blockCreated: 11907934,
    },
  },
};

export const avalancheFujiChain: AvalancheChain = {
  id: 43113,
  name: "Avalanche Fuji",
  nativeCurrency: { decimals: 18, name: "Avalanche Fuji", symbol: "AVAX" },
  rpcUrls: { default: { http: ["https://api.avax-test.network/ext/bc/C/rpc"] } },
  blockExplorers: {
    default: {
      name: "Avalanche Explorer",
      url: "https://subnets-test.avax.network/",
      apiUrl: "https://api.avax-test.network/",
    },
  },
  contracts: {
    multicall3: {
      address: "0xca11bde05977b3631167028862be2a173976ca11",
      blockCreated: 7096959,
    },
  },
  testnet: true,
};
