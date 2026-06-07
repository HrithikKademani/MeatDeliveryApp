export const requireAuth = (user) => !!user;

export const requireRole = (user, role) => {
    return user && user.role === role;
};
