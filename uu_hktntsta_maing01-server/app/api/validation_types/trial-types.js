/* eslint-disable */

const loanCreateDtoInType = shape({
  userId: string(/^(?!\s*$).{1,128}$/).isRequired(),
  itemId: string(/^(?!\s*$).{1,128}$/).isRequired(),
});

const loanListByUserDtoInType = shape({
  userId: string(/^(?!\s*$).{1,128}$/).isRequired(),
});
