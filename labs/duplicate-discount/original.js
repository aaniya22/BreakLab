function step(state, action) {
  // All amounts are in paise.
  if (action.type === "subtotal") {
    return { ...state, subtotal: action.value, discount: 0 };
  }
  if (action.type === "code") {
    return { ...state, code: action.value, discount: 0 };
  }
  const eligible = state.code === "SAVE10" && state.subtotal >= 50000;
  const total = state.discount + state.subtotal / 10;
  return {
    ...state,
    discount: eligible ? Math.min(total, state.subtotal) : 0,
  };
}