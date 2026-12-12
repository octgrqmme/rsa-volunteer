export function calculatedBudgetLineTotal(quantity, unitPrice) {
  if (quantity === '' || quantity == null || unitPrice === '' || unitPrice == null) return null;
  const count = Number(quantity);
  const price = Number(unitPrice);
  if (!Number.isFinite(count) || !Number.isFinite(price) || count < 0 || price < 0) return null;
  const product = count * price;
  return Number.isFinite(product) ? Math.round((product + Number.EPSILON) * 100) / 100 : null;
}

export function isAutomaticBudgetTotal(total, quantity, unitPrice) {
  if (total === '' || total == null) return true;
  const calculated = calculatedBudgetLineTotal(quantity, unitPrice);
  return calculated !== null && Number(total) === calculated;
}

export function syncBudgetTotalInput(totalInput, quantityInput, unitPriceInput, changedInput = null) {
  if (changedInput === totalInput) totalInput.dataset.autoTotal = totalInput.value.trim() === '' ? 'true' : 'false';
  if (totalInput.dataset.autoTotal !== 'true') return;
  const total = calculatedBudgetLineTotal(quantityInput?.value, unitPriceInput?.value);
  totalInput.value = total === null ? '' : String(total);
}
