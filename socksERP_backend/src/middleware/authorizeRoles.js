function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    const role = req.authData?.user?.role;

    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({
        status: false,
        message: "You are not authorized to perform this action.",
        data: null,
        error: null
      });
    }

    next();
  };
}

module.exports = authorizeRoles;
