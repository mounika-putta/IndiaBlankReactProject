/** The customer already using this email address (ignoring case), other than `exceptId`. */
export const findByEmail = (customers, email, exceptId) => {
  const wanted = email?.trim().toLowerCase()
  if (!wanted) return undefined
  return customers.find((c) => c.id !== exceptId && c.email?.trim().toLowerCase() === wanted)
}
