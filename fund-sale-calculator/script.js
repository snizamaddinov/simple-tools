const netInput = document.getElementById('net-amount');
const withholdingInput = document.getElementById('withholding');
const transferInput = document.getElementById('include-transfer');
const error = document.getElementById('error');
const note = document.getElementById('result-note');
const outputIds = ['sale-amount', 'effective-rate', 'tax-amount', 'transfer-fee', 'total-deductions', 'result-net'];
const integerFormat = new Intl.NumberFormat('tr-TR');
const percentFormat = new Intl.NumberFormat('tr-TR', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 3 });

// Amounts are integer kuruş; BigInt keeps upward rounding exact.
function parseMoney(value) {
    const text = value.trim();
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.replaceAll('.', '').split(',');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function formatAmount(cents) {
    return `${integerFormat.format(cents / 100n)},${(cents % 100n).toString().padStart(2, '0')}`;
}

function money(cents) {
    return `${formatAmount(cents)} TL`;
}

function transferFee(cents) {
    if (!transferInput.checked || cents === 0n) return 0n;
    // Garanti BBVA Mobil tariff dated 2026-01-06, reviewed 2026-12-10.
    // The 399,000 TL upper bound follows the tariff's middle band.
    const baseFee = cents <= 830000n ? 797n : cents <= 39900000n ? 1596n : 19941n;
    return (baseFee * 105n + 50n) / 100n;
}

function updateResults() {
    const net = parseMoney(netInput.value);
    const withholding = parseMoney(withholdingInput.value);
    const invalidNet = netInput.value.trim() !== '' && net === null;
    const invalidWithholding = withholdingInput.value.trim() !== '' && (withholding === null || withholding >= 100000n);
    netInput.setAttribute('aria-invalid', String(invalidNet));
    withholdingInput.setAttribute('aria-invalid', String(invalidWithholding));
    error.textContent = invalidNet ? 'Net tutarı sıfır veya pozitif bir tutar olarak, örneğin 10.000,00 biçiminde girin.' : invalidWithholding ? '1.000 TL için stopaj tutarını 0,00 TL ile 999,99 TL arasında girin.' : '';

    if (net === null || withholding === null || invalidWithholding) {
        outputIds.forEach(id => { document.getElementById(id).textContent = '—'; });
        note.textContent = error.textContent ? 'Sonuç için girilen tutarları düzeltin.' : 'Hesaplamak için iki tutarı girin.';
        return;
    }

    const fee = transferFee(net);
    const denominator = 100000n - withholding;
    const numerator = (net + fee) * 100000n;
    const sale = (numerator + denominator - 1n) / denominator;
    const tax = (sale * withholding + 50000n) / 100000n;
    const deductions = tax + fee;
    const resultNet = sale - deductions;
    const values = [money(sale), percentFormat.format(Number(withholding) / 100000), money(tax), money(fee), money(deductions), money(resultNet)];
    outputIds.forEach((id, index) => { document.getElementById(id).textContent = values[index]; });
    note.textContent = resultNet > net ? `Yukarı yuvarlama nedeniyle net ihtiyaçtan ${money(resultNet - net)} fazla kalır.` : 'Kesintiler sonrası net ihtiyaç karşılanır.';
}

[netInput, withholdingInput].forEach(input => {
    input.addEventListener('input', updateResults);
    input.addEventListener('blur', () => {
        const cents = parseMoney(input.value);
        if (cents !== null) input.value = formatAmount(cents);
    });
});
transferInput.addEventListener('change', updateResults);
updateResults();
