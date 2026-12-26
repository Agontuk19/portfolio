"""Keyed hashes that replace visitors' addresses, so that no address is stored."""

import hmac
from ipaddress import IPv4Address, IPv6Address, ip_network
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from datetime import date


class AddressHasher:
    def __init__(self, key: str) -> None:
        self._key = key.encode()

    def __call__(self, address: IPv4Address | IPv6Address) -> bytes:
        return self._digest(_network(address))

    def visitor(self, address: IPv4Address | IPv6Address, agent: str, day: date) -> bytes:
        """Tells visitors apart within one day. The next day, everyone gets a new hash."""
        return self._digest(f"{day.isoformat()}\n{_network(address)}\n{agent}")

    def _digest(self, text: str) -> bytes:
        return hmac.digest(self._key, text.encode(), "sha256")


def _network(address: IPv4Address | IPv6Address) -> str:
    if isinstance(address, IPv6Address):
        # One visitor controls a whole /64 network, and may arrive as mapped IPv4.
        address = address.ipv4_mapped or ip_network((address, 64), strict=False).network_address
    return str(address)
