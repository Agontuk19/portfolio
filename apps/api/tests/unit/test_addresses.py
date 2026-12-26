from datetime import date
from ipaddress import ip_address

from portfolio_api.shared.addresses import AddressHasher


def test_addresses_are_hashed_with_a_key_and_by_network() -> None:
    hash_address = AddressHasher("key")
    home = hash_address(ip_address("2001:db8:1:2::1"))

    assert home == hash_address(ip_address("2001:db8:1:2:ffff::9"))
    assert home != hash_address(ip_address("2001:db8:1:3::1"))
    assert hash_address(ip_address("::ffff:192.0.2.1")) == hash_address(ip_address("192.0.2.1"))
    assert home != AddressHasher("other")(ip_address("2001:db8:1:2::1"))
    assert len(home) == 32


def test_a_visitor_is_recognized_only_within_a_day() -> None:
    hasher, home = AddressHasher("key"), ip_address("192.0.2.1")
    monday, tuesday = date(2026, 12, 21), date(2026, 12, 22)
    visitor = hasher.visitor(home, "Browser", monday)

    assert visitor == hasher.visitor(home, "Browser", monday)
    assert visitor != hasher.visitor(home, "Browser", tuesday)
    assert visitor != hasher.visitor(home, "Another browser", monday)
    assert visitor != hasher(home)
