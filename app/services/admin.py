import app.repositories.admin_users as repo_admin
from app.models import AdminUser
from app.services.passwords import hash_password

# NIST SP 800-63B and the UK NCSC say length beats composition rules. So only length
def register_admin(username, password):
    username = username.strip()
    if not username:
        raise ValueError("No username")
    elif len(password) < 15:
        raise ValueError("Must be atleast 8 charaters")
    elif len(username) >= 64:
        raise ValueError("Username is too long. Must be below 64 characters")
    elif repo_admin.get_by_username(username):
        raise ValueError("Already exists")

    return repo_admin.add(AdminUser(username=username, password_hash=hash_password(password)))