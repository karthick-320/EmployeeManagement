export function calculateCurrentPayroll(employee, structure) {
  // --- 1. Get Base Data ---
  const annualCTC = employee ? parseFloat(employee.annual_ctc) : 0;

  if (!annualCTC || isNaN(annualCTC)) {
    throw new Error("Invalid employee data: annual_ctc is required.");
  }
  // We check for a key rule to ensure the structure object is valid
  if (!structure || typeof structure.basic_pay_percentage === "undefined") {
    throw new Error("Invalid or missing salary structure rules.");
  }

  const monthlyCTC = annualCTC / 12;

  // --- 2. Apply Rules from the 'structure' Object ---
  // All rules now come from the database, not hardcoded in the function.

  // Parse all percentages and fixed values
  const basicPercentage = parseFloat(structure.basic_pay_percentage);
  const hraPercentage = parseFloat(structure.hra_percentage_of_basic) / 100;
  const pfPercentage = parseFloat(structure.pf_percentage_of_basic) / 100;
  const professionalTax = parseFloat(structure.professional_tax);

  // Base TDS rules
  const tdsPercentage = parseFloat(structure.tds_percentage);
  const tdsThreshold = parseFloat(structure.tds_annual_threshold);
  // Higher TDS rule (assuming you add 'tds_higher_percentage' to your table for the 15% rule)
  const tdsHigherPercentage =
    parseFloat(structure.tds_higher_percentage) || tdsPercentage;

  // --- 3. Perform Calculations ---

  // Earnings
  const basicPay = monthlyCTC * basicPercentage;
  const hra = basicPay * hraPercentage;
  const employerPF = basicPay * pfPercentage;
  // Special Allowance is the remaining amount to meet the monthly CTC
  const specialAllowance = monthlyCTC - (basicPay + hra + employerPF);

  // Deductions
  const employeePFDeduction = employerPF; // PF is same for employer & employee

  // General TDS Logic (replaces the 'Manager' specific logic)
  let tdsDeduction;
  if (tdsThreshold > 0 && annualCTC > tdsThreshold) {
    tdsDeduction = monthlyCTC * tdsHigherPercentage; // Use higher rate
  } else {
    tdsDeduction = monthlyCTC * tdsPercentage; // Use base rate
  }

  // Totals
  const grossSalary = basicPay + hra + specialAllowance;
  const totalDeductions = employeePFDeduction + professionalTax + tdsDeduction;
  const netSalary = grossSalary - totalDeductions;

  // --- 4. Return Final Payslip Object ---
  // Using .toFixed(2) to ensure clean currency values
  return {
    monthly_ctc: monthlyCTC.toFixed(2),
    basic_pay: basicPay.toFixed(2),
    hra: hra.toFixed(2),
    special_allowance: specialAllowance.toFixed(2),
    gross_salary: grossSalary.toFixed(2),
    pf_deduction: employeePFDeduction.toFixed(2),
    tds_deduction: tdsDeduction.toFixed(2),
    other_deductions: professionalTax.toFixed(2), // This is the Professional Tax
    total_deductions: totalDeductions.toFixed(2),
    net_salary: netSalary.toFixed(2),
    payment_status: "pending",
  };
}
