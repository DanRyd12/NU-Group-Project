from app.repositories import admin_users
from app.services.passwords import hash_password, verify_password

# Checked when the username doesn't exist, so a wrong username takes as long
# as a wrong password and response times don't reveal which usernames exist
_DUMMY_HASH = hash_password("dummy-password")


def authenticate(username, password):
    """Return the AdminUser if the credentials are valid, otherwise None."""
    user = admin_users.get_by_username(username)
    if user is None:
        verify_password(_DUMMY_HASH, password)
        return None
    if not verify_password(user.password_hash, password):
        return None
    return user
