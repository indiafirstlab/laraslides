<?php

namespace App\Actions;

class FindNetworkAddresses
{
    /**
     * Find this computer's addresses on the local network, most likely one first.
     *
     * @return list<string>
     */
    public function handle(): array
    {
        $addresses = [];

        foreach (net_get_interfaces() ?: [] as $interface) {
            if (! ($interface['up'] ?? false)) {
                continue;
            }

            foreach ($interface['unicast'] ?? [] as $unicast) {
                $address = $unicast['address'] ?? '';

                if ($this->isPrivateIpv4($address)) {
                    $addresses[] = $address;
                }
            }
        }

        $preferred = $this->addressUsedForOutgoingTraffic();

        if ($preferred !== null && $this->isPrivateIpv4($preferred)) {
            array_unshift($addresses, $preferred);
        }

        return array_values(array_unique($addresses));
    }

    /**
     * Opening a UDP socket picks a route without sending anything.
     */
    private function addressUsedForOutgoingTraffic(): ?string
    {
        $socket = @stream_socket_client('udp://192.0.2.1:9');

        if ($socket === false) {
            return null;
        }

        $name = stream_socket_get_name($socket, false);
        fclose($socket);

        return $name === false ? null : explode(':', $name)[0];
    }

    private function isPrivateIpv4(string $address): bool
    {
        return filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false
            && preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/', $address) === 1;
    }
}
