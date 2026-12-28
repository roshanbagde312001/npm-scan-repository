const users = [];

exports.findAll = () => users;

exports.create = (email) => {
  const user = { id: users.length + 1, email };
  users.push(user);
  return user;
};