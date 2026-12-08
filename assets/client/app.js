
// Early BookFor Selection
window.bk_earlyBookFor = 'myself';

window.bk_setEarlyBookFor = function(val){
    window.bk_earlyBookFor = val;
};

// ============================================================
//  THURAYA — CLIENT SELF-BOOKING   app.js
//  Same Firebase backend as the Staff OS.
//  Collections read:  Menu_Settings_V2, Users (techs),
//                     Appointments, Tax_Settings, Promos,
//                     Client_Users
//  Collections write: Client_Users, Appointments,
//                     Promos (usedCount)
// ============================================================

// ── Firebase config loaded from firebase-config.js ───────────
// Switches automatically between production and staging
const firebaseConfig = window.ThurayaOrdinaryStaging.requireReady().firebase;

if (!firebase.apps.length) throw Error('SEALED_STAGING_BOOTSTRAP_REQUIRED');
const auth = firebase.auth();
const db   = firebase.firestore();
const googleProvider = new firebase.auth.GoogleAuthProvider();

// ── State ─────────────────────────────────────────────────
let bk_currentUser    = null;
let bk_clientProfile  = null;
let bk_isGuest        = false;
let bk_menuServices   = [];
let bk_liveTaxes      = [];
let bk_taxInclusive   = null;
let bk_taxPolicy      = null;
let bk_techs          = [];
let bk_selectedDept   = 'Hand';
let bk_selectedServices = [];
let bk_activePromo    = null;
let bk_confirmedAppt  = null;
let _screenHistory    = ['screen-welcome'];
const todayStr        = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
})();

// -- THURAYA Client international phone capture (Staff parity) --
(function(){
    const countryList = [
        { iso2: 'GH', name: 'Ghana', callingCode: '+233', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'NG', name: 'Nigeria', callingCode: '+234', trunkPrefix: '0', minNational: 7, maxNational: 10 },
        { iso2: 'CI', name: 'Cote d\'Ivoire', callingCode: '+225', trunkPrefix: '', minNational: 8, maxNational: 10 },
        { iso2: 'KE', name: 'Kenya', callingCode: '+254', trunkPrefix: '0', minNational: 7, maxNational: 9 },
        { iso2: 'ZA', name: 'South Africa', callingCode: '+27', trunkPrefix: '0', minNational: 9, maxNational: 9 },
        { iso2: 'GB', name: 'United Kingdom', callingCode: '+44', trunkPrefix: '0', minNational: 9, maxNational: 10 },
        { iso2: 'US', name: 'United States', callingCode: '+1', trunkPrefix: '', minNational: 10, maxNational: 10 },
        { iso2: 'CA', name: 'Canada', callingCode: '+1', trunkPrefix: '', minNational: 10, maxNational: 10 },
        { iso2: 'AF', name: 'Afghanistan', callingCode: '+93', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'AX', name: 'Aland Islands', callingCode: '+358', trunkPrefix: '0', minNational: 5, maxNational: 12 },
        { iso2: 'AL', name: 'Albania', callingCode: '+355', trunkPrefix: '0', minNational: 6, maxNational: 9 },
        { iso2: 'DZ', name: 'Algeria', callingCode: '+213', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'AS', name: 'American Samoa', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'AD', name: 'Andorra', callingCode: '+376', trunkPrefix: '', minNational: 6, maxNational: 9 },
        { iso2: 'AO', name: 'Angola', callingCode: '+244', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'AI', name: 'Anguilla', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'AG', name: 'Antigua and Barbuda', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'AR', name: 'Argentina', callingCode: '+54', trunkPrefix: '0', minNational: 10, maxNational: 11 },
        { iso2: 'AM', name: 'Armenia', callingCode: '+374', trunkPrefix: '0', nationalLength: 8 },
        { iso2: 'AW', name: 'Aruba', callingCode: '+297', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'AC', name: 'Ascension Island', callingCode: '+247', trunkPrefix: '', minNational: 5, maxNational: 6 },
        { iso2: 'AU', name: 'Australia', callingCode: '+61', trunkPrefix: '0', minNational: 5, maxNational: 12 },
        { iso2: 'AT', name: 'Austria', callingCode: '+43', trunkPrefix: '0', minNational: 4, maxNational: 13 },
        { iso2: 'AZ', name: 'Azerbaijan', callingCode: '+994', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'BS', name: 'Bahamas', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'BH', name: 'Bahrain', callingCode: '+973', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'BD', name: 'Bangladesh', callingCode: '+880', trunkPrefix: '0', minNational: 6, maxNational: 10 },
        { iso2: 'BB', name: 'Barbados', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'BY', name: 'Belarus', callingCode: '+375', trunkPrefix: '8', minNational: 6, maxNational: 11 },
        { iso2: 'BE', name: 'Belgium', callingCode: '+32', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'BZ', name: 'Belize', callingCode: '+501', trunkPrefix: '', minNational: 7, maxNational: 11 },
        { iso2: 'BJ', name: 'Benin', callingCode: '+229', trunkPrefix: '', minNational: 8, maxNational: 10 },
        { iso2: 'BM', name: 'Bermuda', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'BT', name: 'Bhutan', callingCode: '+975', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'BO', name: 'Bolivia', callingCode: '+591', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'BA', name: 'Bosnia and Herzegovina', callingCode: '+387', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'BW', name: 'Botswana', callingCode: '+267', trunkPrefix: '', minNational: 7, maxNational: 10 },
        { iso2: 'BR', name: 'Brazil', callingCode: '+55', trunkPrefix: '0', minNational: 8, maxNational: 11 },
        { iso2: 'IO', name: 'British Indian Ocean Territory', callingCode: '+246', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'VG', name: 'British Virgin Islands', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'BN', name: 'Brunei', callingCode: '+673', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'BG', name: 'Bulgaria', callingCode: '+359', trunkPrefix: '0', minNational: 6, maxNational: 12 },
        { iso2: 'BF', name: 'Burkina Faso', callingCode: '+226', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'BI', name: 'Burundi', callingCode: '+257', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'KH', name: 'Cambodia', callingCode: '+855', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'CM', name: 'Cameroon', callingCode: '+237', trunkPrefix: '', minNational: 8, maxNational: 9 },
        { iso2: 'CV', name: 'Cape Verde', callingCode: '+238', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'BQ', name: 'Caribbean Netherlands', callingCode: '+599', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'KY', name: 'Cayman Islands', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'CF', name: 'Central African Republic', callingCode: '+236', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'TD', name: 'Chad', callingCode: '+235', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'CL', name: 'Chile', callingCode: '+56', trunkPrefix: '', minNational: 9, maxNational: 11 },
        { iso2: 'CN', name: 'China', callingCode: '+86', trunkPrefix: '0', minNational: 7, maxNational: 12 },
        { iso2: 'CX', name: 'Christmas Island', callingCode: '+61', trunkPrefix: '0', minNational: 6, maxNational: 12 },
        { iso2: 'CC', name: 'Cocos (Keeling) Islands', callingCode: '+61', trunkPrefix: '0', minNational: 6, maxNational: 12 },
        { iso2: 'CO', name: 'Colombia', callingCode: '+57', trunkPrefix: '0', minNational: 8, maxNational: 11 },
        { iso2: 'KM', name: 'Comoros', callingCode: '+269', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'CK', name: 'Cook Islands', callingCode: '+682', trunkPrefix: '', nationalLength: 5 },
        { iso2: 'CR', name: 'Costa Rica', callingCode: '+506', trunkPrefix: '', minNational: 8, maxNational: 10 },
        { iso2: 'HR', name: 'Croatia', callingCode: '+385', trunkPrefix: '0', minNational: 7, maxNational: 9 },
        { iso2: 'CU', name: 'Cuba', callingCode: '+53', trunkPrefix: '0', minNational: 6, maxNational: 10 },
        { iso2: 'CW', name: 'Curacao', callingCode: '+599', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'CY', name: 'Cyprus', callingCode: '+357', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'CZ', name: 'Czechia', callingCode: '+420', trunkPrefix: '', minNational: 9, maxNational: 12 },
        { iso2: 'DK', name: 'Denmark', callingCode: '+45', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'DJ', name: 'Djibouti', callingCode: '+253', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'DM', name: 'Dominica', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'DO', name: 'Dominican Republic', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'CD', name: 'DR Congo', callingCode: '+243', trunkPrefix: '0', minNational: 7, maxNational: 10 },
        { iso2: 'EC', name: 'Ecuador', callingCode: '+593', trunkPrefix: '0', minNational: 8, maxNational: 11 },
        { iso2: 'EG', name: 'Egypt', callingCode: '+20', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'SV', name: 'El Salvador', callingCode: '+503', trunkPrefix: '', minNational: 7, maxNational: 11 },
        { iso2: 'GQ', name: 'Equatorial Guinea', callingCode: '+240', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'ER', name: 'Eritrea', callingCode: '+291', trunkPrefix: '0', nationalLength: 7 },
        { iso2: 'EE', name: 'Estonia', callingCode: '+372', trunkPrefix: '', minNational: 7, maxNational: 10 },
        { iso2: 'SZ', name: 'Eswatini', callingCode: '+268', trunkPrefix: '', minNational: 8, maxNational: 9 },
        { iso2: 'ET', name: 'Ethiopia', callingCode: '+251', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'FK', name: 'Falkland Islands', callingCode: '+500', trunkPrefix: '', nationalLength: 5 },
        { iso2: 'FO', name: 'Faroe Islands', callingCode: '+298', trunkPrefix: '', nationalLength: 6 },
        { iso2: 'FJ', name: 'Fiji', callingCode: '+679', trunkPrefix: '', minNational: 7, maxNational: 11 },
        { iso2: 'FI', name: 'Finland', callingCode: '+358', trunkPrefix: '0', minNational: 5, maxNational: 12 },
        { iso2: 'FR', name: 'France', callingCode: '+33', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'GF', name: 'French Guiana', callingCode: '+594', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'PF', name: 'French Polynesia', callingCode: '+689', trunkPrefix: '', minNational: 6, maxNational: 9 },
        { iso2: 'GA', name: 'Gabon', callingCode: '+241', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'GM', name: 'Gambia', callingCode: '+220', trunkPrefix: '', minNational: 7, maxNational: 9 },
        { iso2: 'GE', name: 'Georgia', callingCode: '+995', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'DE', name: 'Germany', callingCode: '+49', trunkPrefix: '0', minNational: 4, maxNational: 13 },
        { iso2: 'GI', name: 'Gibraltar', callingCode: '+350', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'GR', name: 'Greece', callingCode: '+30', trunkPrefix: '', minNational: 10, maxNational: 12 },
        { iso2: 'GL', name: 'Greenland', callingCode: '+299', trunkPrefix: '', nationalLength: 6 },
        { iso2: 'GD', name: 'Grenada', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'GP', name: 'Guadeloupe', callingCode: '+590', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'GU', name: 'Guam', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'GT', name: 'Guatemala', callingCode: '+502', trunkPrefix: '', minNational: 8, maxNational: 11 },
        { iso2: 'GG', name: 'Guernsey', callingCode: '+44', trunkPrefix: '0', minNational: 7, maxNational: 10 },
        { iso2: 'GN', name: 'Guinea', callingCode: '+224', trunkPrefix: '', minNational: 8, maxNational: 9 },
        { iso2: 'GW', name: 'Guinea-Bissau', callingCode: '+245', trunkPrefix: '', minNational: 7, maxNational: 9 },
        { iso2: 'GY', name: 'Guyana', callingCode: '+592', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'HT', name: 'Haiti', callingCode: '+509', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'HN', name: 'Honduras', callingCode: '+504', trunkPrefix: '', minNational: 8, maxNational: 11 },
        { iso2: 'HK', name: 'Hong Kong', callingCode: '+852', trunkPrefix: '', minNational: 5, maxNational: 11 },
        { iso2: 'HU', name: 'Hungary', callingCode: '+36', trunkPrefix: '06', minNational: 8, maxNational: 9 },
        { iso2: 'IS', name: 'Iceland', callingCode: '+354', trunkPrefix: '', minNational: 7, maxNational: 9 },
        { iso2: 'IN', name: 'India', callingCode: '+91', trunkPrefix: '0', minNational: 8, maxNational: 13 },
        { iso2: 'ID', name: 'Indonesia', callingCode: '+62', trunkPrefix: '0', minNational: 7, maxNational: 13 },
        { iso2: 'IR', name: 'Iran', callingCode: '+98', trunkPrefix: '0', minNational: 4, maxNational: 10 },
        { iso2: 'IQ', name: 'Iraq', callingCode: '+964', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'IE', name: 'Ireland', callingCode: '+353', trunkPrefix: '0', minNational: 7, maxNational: 10 },
        { iso2: 'IM', name: 'Isle of Man', callingCode: '+44', trunkPrefix: '0', nationalLength: 10 },
        { iso2: 'IL', name: 'Israel', callingCode: '+972', trunkPrefix: '0', minNational: 7, maxNational: 12 },
        { iso2: 'IT', name: 'Italy', callingCode: '+39', trunkPrefix: '', minNational: 6, maxNational: 12 },
        { iso2: 'JM', name: 'Jamaica', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'JP', name: 'Japan', callingCode: '+81', trunkPrefix: '0', minNational: 8, maxNational: 13 },
        { iso2: 'JE', name: 'Jersey', callingCode: '+44', trunkPrefix: '0', nationalLength: 10 },
        { iso2: 'JO', name: 'Jordan', callingCode: '+962', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'KZ', name: 'Kazakhstan', callingCode: '+7', trunkPrefix: '8', minNational: 10, maxNational: 14 },
        { iso2: 'KI', name: 'Kiribati', callingCode: '+686', trunkPrefix: '0', minNational: 5, maxNational: 8 },
        { iso2: 'XK', name: 'Kosovo', callingCode: '+383', trunkPrefix: '0', minNational: 8, maxNational: 12 },
        { iso2: 'KW', name: 'Kuwait', callingCode: '+965', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'KG', name: 'Kyrgyzstan', callingCode: '+996', trunkPrefix: '0', minNational: 9, maxNational: 10 },
        { iso2: 'LA', name: 'Laos', callingCode: '+856', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'LV', name: 'Latvia', callingCode: '+371', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'LB', name: 'Lebanon', callingCode: '+961', trunkPrefix: '0', minNational: 7, maxNational: 8 },
        { iso2: 'LS', name: 'Lesotho', callingCode: '+266', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'LR', name: 'Liberia', callingCode: '+231', trunkPrefix: '0', minNational: 7, maxNational: 9 },
        { iso2: 'LY', name: 'Libya', callingCode: '+218', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'LI', name: 'Liechtenstein', callingCode: '+423', trunkPrefix: '0', minNational: 7, maxNational: 9 },
        { iso2: 'LT', name: 'Lithuania', callingCode: '+370', trunkPrefix: '0', nationalLength: 8 },
        { iso2: 'LU', name: 'Luxembourg', callingCode: '+352', trunkPrefix: '', minNational: 4, maxNational: 11 },
        { iso2: 'MO', name: 'Macau', callingCode: '+853', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'MG', name: 'Madagascar', callingCode: '+261', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'MW', name: 'Malawi', callingCode: '+265', trunkPrefix: '0', minNational: 7, maxNational: 9 },
        { iso2: 'MY', name: 'Malaysia', callingCode: '+60', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'MV', name: 'Maldives', callingCode: '+960', trunkPrefix: '', minNational: 7, maxNational: 10 },
        { iso2: 'ML', name: 'Mali', callingCode: '+223', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'MT', name: 'Malta', callingCode: '+356', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'MH', name: 'Marshall Islands', callingCode: '+692', trunkPrefix: '1', nationalLength: 7 },
        { iso2: 'MQ', name: 'Martinique', callingCode: '+596', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'MR', name: 'Mauritania', callingCode: '+222', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'MU', name: 'Mauritius', callingCode: '+230', trunkPrefix: '', minNational: 7, maxNational: 10 },
        { iso2: 'YT', name: 'Mayotte', callingCode: '+262', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'MX', name: 'Mexico', callingCode: '+52', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'FM', name: 'Micronesia', callingCode: '+691', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'MD', name: 'Moldova', callingCode: '+373', trunkPrefix: '0', nationalLength: 8 },
        { iso2: 'MC', name: 'Monaco', callingCode: '+377', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'MN', name: 'Mongolia', callingCode: '+976', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'ME', name: 'Montenegro', callingCode: '+382', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'MS', name: 'Montserrat', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'MA', name: 'Morocco', callingCode: '+212', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'MZ', name: 'Mozambique', callingCode: '+258', trunkPrefix: '', minNational: 8, maxNational: 9 },
        { iso2: 'MM', name: 'Myanmar', callingCode: '+95', trunkPrefix: '0', minNational: 6, maxNational: 10 },
        { iso2: 'NA', name: 'Namibia', callingCode: '+264', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'NR', name: 'Nauru', callingCode: '+674', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'NP', name: 'Nepal', callingCode: '+977', trunkPrefix: '0', minNational: 8, maxNational: 11 },
        { iso2: 'NL', name: 'Netherlands', callingCode: '+31', trunkPrefix: '0', minNational: 5, maxNational: 11 },
        { iso2: 'NC', name: 'New Caledonia', callingCode: '+687', trunkPrefix: '', nationalLength: 6 },
        { iso2: 'NZ', name: 'New Zealand', callingCode: '+64', trunkPrefix: '0', minNational: 5, maxNational: 10 },
        { iso2: 'NI', name: 'Nicaragua', callingCode: '+505', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'NE', name: 'Niger', callingCode: '+227', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'NU', name: 'Niue', callingCode: '+683', trunkPrefix: '', minNational: 4, maxNational: 7 },
        { iso2: 'NF', name: 'Norfolk Island', callingCode: '+672', trunkPrefix: '', nationalLength: 6 },
        { iso2: 'KP', name: 'North Korea', callingCode: '+850', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'MK', name: 'North Macedonia', callingCode: '+389', trunkPrefix: '0', nationalLength: 8 },
        { iso2: 'MP', name: 'Northern Mariana Islands', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'NO', name: 'Norway', callingCode: '+47', trunkPrefix: '', minNational: 5, maxNational: 8 },
        { iso2: 'OM', name: 'Oman', callingCode: '+968', trunkPrefix: '', minNational: 7, maxNational: 9 },
        { iso2: 'PK', name: 'Pakistan', callingCode: '+92', trunkPrefix: '0', minNational: 8, maxNational: 12 },
        { iso2: 'PW', name: 'Palau', callingCode: '+680', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'PS', name: 'Palestine', callingCode: '+970', trunkPrefix: '0', minNational: 8, maxNational: 10 },
        { iso2: 'PA', name: 'Panama', callingCode: '+507', trunkPrefix: '', minNational: 7, maxNational: 11 },
        { iso2: 'PG', name: 'Papua New Guinea', callingCode: '+675', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'PY', name: 'Paraguay', callingCode: '+595', trunkPrefix: '0', minNational: 6, maxNational: 11 },
        { iso2: 'PE', name: 'Peru', callingCode: '+51', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'PH', name: 'Philippines', callingCode: '+63', trunkPrefix: '0', minNational: 6, maxNational: 13 },
        { iso2: 'PL', name: 'Poland', callingCode: '+48', trunkPrefix: '', minNational: 6, maxNational: 10 },
        { iso2: 'PT', name: 'Portugal', callingCode: '+351', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'PR', name: 'Puerto Rico', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'QA', name: 'Qatar', callingCode: '+974', trunkPrefix: '', minNational: 7, maxNational: 11 },
        { iso2: 'CG', name: 'Republic of the Congo', callingCode: '+242', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'RE', name: 'Reunion', callingCode: '+262', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'RO', name: 'Romania', callingCode: '+40', trunkPrefix: '0', minNational: 6, maxNational: 9 },
        { iso2: 'RU', name: 'Russia', callingCode: '+7', trunkPrefix: '8', minNational: 10, maxNational: 14 },
        { iso2: 'RW', name: 'Rwanda', callingCode: '+250', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'BL', name: 'Saint Barthelemy', callingCode: '+590', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'SH', name: 'Saint Helena', callingCode: '+290', trunkPrefix: '', minNational: 4, maxNational: 5 },
        { iso2: 'KN', name: 'Saint Kitts and Nevis', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'LC', name: 'Saint Lucia', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'MF', name: 'Saint Martin', callingCode: '+590', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'PM', name: 'Saint Pierre and Miquelon', callingCode: '+508', trunkPrefix: '0', minNational: 6, maxNational: 9 },
        { iso2: 'VC', name: 'Saint Vincent and the Grenadines', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'WS', name: 'Samoa', callingCode: '+685', trunkPrefix: '', minNational: 5, maxNational: 10 },
        { iso2: 'SM', name: 'San Marino', callingCode: '+378', trunkPrefix: '', minNational: 8, maxNational: 10 },
        { iso2: 'ST', name: 'Sao Tome and Principe', callingCode: '+239', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'SA', name: 'Saudi Arabia', callingCode: '+966', trunkPrefix: '0', minNational: 9, maxNational: 10 },
        { iso2: 'SN', name: 'Senegal', callingCode: '+221', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'RS', name: 'Serbia', callingCode: '+381', trunkPrefix: '0', minNational: 6, maxNational: 12 },
        { iso2: 'SC', name: 'Seychelles', callingCode: '+248', trunkPrefix: '', nationalLength: 7 },
        { iso2: 'SL', name: 'Sierra Leone', callingCode: '+232', trunkPrefix: '0', nationalLength: 8 },
        { iso2: 'SG', name: 'Singapore', callingCode: '+65', trunkPrefix: '', minNational: 8, maxNational: 11 },
        { iso2: 'SX', name: 'Sint Maarten', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'SK', name: 'Slovakia', callingCode: '+421', trunkPrefix: '0', minNational: 6, maxNational: 9 },
        { iso2: 'SI', name: 'Slovenia', callingCode: '+386', trunkPrefix: '0', minNational: 5, maxNational: 8 },
        { iso2: 'SB', name: 'Solomon Islands', callingCode: '+677', trunkPrefix: '', minNational: 5, maxNational: 7 },
        { iso2: 'SO', name: 'Somalia', callingCode: '+252', trunkPrefix: '0', minNational: 6, maxNational: 9 },
        { iso2: 'KR', name: 'South Korea', callingCode: '+82', trunkPrefix: '0', minNational: 5, maxNational: 13 },
        { iso2: 'SS', name: 'South Sudan', callingCode: '+211', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'ES', name: 'Spain', callingCode: '+34', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'LK', name: 'Sri Lanka', callingCode: '+94', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'SD', name: 'Sudan', callingCode: '+249', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'SR', name: 'Suriname', callingCode: '+597', trunkPrefix: '', minNational: 6, maxNational: 7 },
        { iso2: 'SJ', name: 'Svalbard and Jan Mayen', callingCode: '+47', trunkPrefix: '', minNational: 5, maxNational: 8 },
        { iso2: 'SE', name: 'Sweden', callingCode: '+46', trunkPrefix: '0', minNational: 6, maxNational: 12 },
        { iso2: 'CH', name: 'Switzerland', callingCode: '+41', trunkPrefix: '0', minNational: 9, maxNational: 12 },
        { iso2: 'SY', name: 'Syria', callingCode: '+963', trunkPrefix: '0', minNational: 8, maxNational: 9 },
        { iso2: 'TW', name: 'Taiwan', callingCode: '+886', trunkPrefix: '0', minNational: 7, maxNational: 11 },
        { iso2: 'TJ', name: 'Tajikistan', callingCode: '+992', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'TZ', name: 'Tanzania', callingCode: '+255', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'TH', name: 'Thailand', callingCode: '+66', trunkPrefix: '0', minNational: 8, maxNational: 13 },
        { iso2: 'TL', name: 'Timor-Leste', callingCode: '+670', trunkPrefix: '', minNational: 7, maxNational: 8 },
        { iso2: 'TG', name: 'Togo', callingCode: '+228', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'TK', name: 'Tokelau', callingCode: '+690', trunkPrefix: '', minNational: 4, maxNational: 7 },
        { iso2: 'TO', name: 'Tonga', callingCode: '+676', trunkPrefix: '', minNational: 5, maxNational: 7 },
        { iso2: 'TT', name: 'Trinidad and Tobago', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'TA', name: 'Tristan da Cunha', callingCode: '+290', trunkPrefix: '', nationalLength: 4 },
        { iso2: 'TN', name: 'Tunisia', callingCode: '+216', trunkPrefix: '', nationalLength: 8 },
        { iso2: 'TR', name: 'Turkiye', callingCode: '+90', trunkPrefix: '0', minNational: 7, maxNational: 13 },
        { iso2: 'TM', name: 'Turkmenistan', callingCode: '+993', trunkPrefix: '8', nationalLength: 8 },
        { iso2: 'TC', name: 'Turks and Caicos Islands', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'TV', name: 'Tuvalu', callingCode: '+688', trunkPrefix: '', minNational: 5, maxNational: 7 },
        { iso2: 'VI', name: 'U.S. Virgin Islands', callingCode: '+1', trunkPrefix: '', nationalLength: 10 },
        { iso2: 'UG', name: 'Uganda', callingCode: '+256', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'UA', name: 'Ukraine', callingCode: '+380', trunkPrefix: '0', minNational: 9, maxNational: 10 },
        { iso2: 'AE', name: 'United Arab Emirates', callingCode: '+971', trunkPrefix: '0', minNational: 5, maxNational: 12 },
        { iso2: 'UY', name: 'Uruguay', callingCode: '+598', trunkPrefix: '0', minNational: 4, maxNational: 12 },
        { iso2: 'UZ', name: 'Uzbekistan', callingCode: '+998', trunkPrefix: '', nationalLength: 9 },
        { iso2: 'VU', name: 'Vanuatu', callingCode: '+678', trunkPrefix: '', minNational: 5, maxNational: 7 },
        { iso2: 'VA', name: 'Vatican City', callingCode: '+39', trunkPrefix: '', minNational: 6, maxNational: 12 },
        { iso2: 'VE', name: 'Venezuela', callingCode: '+58', trunkPrefix: '0', nationalLength: 10 },
        { iso2: 'VN', name: 'Vietnam', callingCode: '+84', trunkPrefix: '0', minNational: 7, maxNational: 10 },
        { iso2: 'WF', name: 'Wallis and Futuna', callingCode: '+681', trunkPrefix: '', minNational: 6, maxNational: 9 },
        { iso2: 'EH', name: 'Western Sahara', callingCode: '+212', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'YE', name: 'Yemen', callingCode: '+967', trunkPrefix: '0', minNational: 7, maxNational: 9 },
        { iso2: 'ZM', name: 'Zambia', callingCode: '+260', trunkPrefix: '0', nationalLength: 9 },
        { iso2: 'ZW', name: 'Zimbabwe', callingCode: '+263', trunkPrefix: '0', minNational: 7, maxNational: 10 }
    ];
    const countryByIso = countryList.reduce((acc, item) => {
        acc[item.iso2] = item;
        return acc;
    }, {});

    const phoneState = {
        acctAltManual: false
    };

    function compactDigits(value) {
        return String(value || '').replace(/\D/g, '');
    }

    function unique(values) {
        const out = [];
        const seen = new Set();
        values.forEach(value => {
            const clean = String(value || '').trim();
            if (!clean || seen.has(clean)) return;
            seen.add(clean);
            out.push(clean);
        });
        return out;
    }

    function countryForIso(countryIso2) {
        const iso = String(countryIso2 || 'GH').trim().toUpperCase();
        return countryByIso[iso] || countryByIso.GH;
    }

    function countryForPhoneValue(value, fallbackIso2) {
        const rawDigits = compactDigits(value);
        const withoutInternationalPrefix = rawDigits.startsWith('00') ? rawDigits.slice(2) : rawDigits;
        const sorted = countryList.slice().sort((a, b) => compactDigits(b.callingCode).length - compactDigits(a.callingCode).length);
        const match = sorted.find(country => withoutInternationalPrefix.startsWith(compactDigits(country.callingCode)));
        return match || countryForIso(fallbackIso2 || 'GH');
    }

    function legacyPhoneFor(country, national, rawDigits) {
        if (!national) return '';
        if (country.trunkPrefix && !national.startsWith(country.trunkPrefix)) return `${country.trunkPrefix}${national}`;
        return rawDigits || national;
    }

    function aliasesForParts(country, national, rawDigits) {
        const callingDigits = compactDigits(country.callingCode);
        const aliases = [
            rawDigits,
            national,
            `${callingDigits}${national}`,
            `${country.callingCode}${national}`
        ];
        if (country.trunkPrefix) aliases.push(`${country.trunkPrefix}${national}`);
        return unique(aliases);
    }

    function maxNationalLength(country) {
        const callingDigits = compactDigits(country.callingCode);
        return Math.max(4, 15 - callingDigits.length);
    }

    function validateNational(country, national) {
        if (!national) return false;
        const maxByCallingCode = maxNationalLength(country);
        if (country.nationalLength) return national.length === country.nationalLength && national.length <= maxByCallingCode;
        const min = country.minNational || 4;
        const max = Math.min(country.maxNational || maxByCallingCode, maxByCallingCode);
        return national.length >= min && national.length <= max;
    }

    function normalize(countryIso2, input) {
        const country = countryForIso(countryIso2);
        const raw = String(input || '').trim();
        const rawDigits = compactDigits(raw);
        const callingDigits = compactDigits(country.callingCode);
        let national = rawDigits;

        if (national.startsWith(`00${callingDigits}`)) {
            national = national.slice(callingDigits.length + 2);
        } else if (national.startsWith(callingDigits) && national.length > callingDigits.length) {
            national = national.slice(callingDigits.length);
        }

        if (country.trunkPrefix && national.startsWith(country.trunkPrefix) && national.length > country.trunkPrefix.length) {
            national = national.slice(country.trunkPrefix.length);
        }

        const valid = validateNational(country, national);
        const phoneE164 = valid ? `${country.callingCode}${national}` : '';
        return {
            countryIso2: country.iso2,
            countryCallingCode: country.callingCode,
            phoneNational: national,
            phoneE164,
            phoneAliases: aliasesForParts(country, national, rawDigits),
            legacyPhone: valid ? legacyPhoneFor(country, national, rawDigits) : '',
            valid,
            error: valid ? '' : `Enter a valid ${country.name} phone number.`
        };
    }

    function normalizeFlexible(input, fallbackIso2) {
        const raw = String(input || '').trim();
        const rawDigits = compactDigits(raw);
        const fallback = countryForIso(fallbackIso2 || 'GH');
        if (!rawDigits) return normalize(fallback.iso2, raw);
        const looksInternational = raw.startsWith('+') || rawDigits.startsWith('00');
        const country = looksInternational ? countryForPhoneValue(raw, fallback.iso2) : fallback;
        return normalize(country.iso2, raw);
    }

    function aliasesForValue(value, countryIso2) {
        const raw = String(value || '').trim();
        const country = countryForPhoneValue(raw, countryIso2 || 'GH');
        const normalized = normalize(country.iso2, raw);
        const compact = raw.toLowerCase().replace(/[\s-]/g, '');
        const aliases = normalized.phoneAliases.slice();
        aliases.push(compact, compactDigits(raw));
        if (compactDigits(raw)) aliases.push(`+${compactDigits(raw)}`);
        return unique(aliases);
    }

    function clientAliasSet(client) {
        const aliases = new Set();
        const addValue = value => {
            if (value == null || value === '') return;
            aliasesForValue(value, client.countryIso2 || 'GH').forEach(alias => aliases.add(String(alias).toLowerCase()));
        };
        [
            client.id,
            client.Tel_Number,
            client.clientPhone,
            client.phone,
            client.primaryPhone,
            client.bookedByPhone,
            client.legacyPhone,
            client.phoneNational,
            client.phoneE164
        ].forEach(addValue);
        if (Array.isArray(client.phoneAliases)) client.phoneAliases.forEach(addValue);
        return aliases;
    }

    function clientMatchesSearch(client, query) {
        const val = String(query || '').trim().toLowerCase();
        if (!val) return false;
        const name = `${client?.Forename || ''} ${client?.Surname || client?.name || ''}`.toLowerCase();
        if (name.includes(val)) return true;
        const clientAliases = clientAliasSet(client || {});
        return aliasesForValue(val, client?.countryIso2 || 'GH').some(alias => clientAliases.has(String(alias).toLowerCase()));
    }

    async function findDuplicateClient(phoneInfo) {
        if (!phoneInfo || !phoneInfo.valid || !phoneInfo.legacyPhone || typeof db === 'undefined') return null;
        const aliases = unique([phoneInfo.legacyPhone, ...(phoneInfo.phoneAliases || [])]);
        const clientsRef = db.collection('Clients');

        try {
            const exact = await clientsRef.doc(phoneInfo.legacyPhone).get();
            if (exact.exists) return { id: exact.id, ...(exact.data() || {}) };
        } catch (e) {
            console.warn('Client duplicate exact lookup skipped:', e);
        }

        const scalarFields = ['Tel_Number', 'legacyPhone', 'phoneE164', 'phoneNational', 'phone', 'clientPhone'];
        for (const field of scalarFields) {
            for (const alias of aliases) {
                try {
                    const snap = await clientsRef.where(field, '==', alias).limit(1).get();
                    let found = null;
                    snap.forEach(doc => { if (!found) found = { id: doc.id, ...(doc.data() || {}) }; });
                    if (found) return found;
                } catch (e) {
                    console.warn(`Client duplicate ${field} lookup skipped:`, e);
                    break;
                }
            }
        }

        for (const alias of aliases) {
            try {
                const snap = await clientsRef.where('phoneAliases', 'array-contains', alias).limit(1).get();
                let found = null;
                snap.forEach(doc => { if (!found) found = { id: doc.id, ...(doc.data() || {}) }; });
                if (found) return found;
            } catch (e) {
                console.warn('Client duplicate alias lookup skipped:', e);
                break;
            }
        }

        return null;
    }

    function duplicateMatchesLegacy(duplicateClient, legacyPhone) {
        if (!duplicateClient || !legacyPhone) return false;
        return String(duplicateClient.id || '') === String(legacyPhone || '');
    }

    function primaryFromClientData(clientData) {
        clientData = clientData || {};
        const country = clientData.countryIso2
            ? countryForIso(clientData.countryIso2)
            : (clientData.phoneE164 ? countryForPhoneValue(clientData.phoneE164, 'GH') : countryForIso('GH'));
        const candidates = [
            clientData.phoneE164,
            clientData.legacyPhone,
            clientData.Tel_Number,
            clientData.phone,
            clientData.clientPhone,
            clientData.primaryPhone,
            clientData.bookedByPhone,
            clientData.phoneNational
        ];
        for (const candidate of candidates) {
            const raw = String(candidate || '').trim();
            if (!raw) continue;
            const normalized = normalize(country.iso2, raw);
            if (normalized.valid) return { ...normalized, localValue: normalized.legacyPhone || raw };
        }
        const blank = normalize(country.iso2, '');
        return { ...blank, localValue: String(clientData.Tel_Number || clientData.phone || clientData.legacyPhone || '') };
    }

    function alternativeFromClientData(clientData) {
        clientData = clientData || {};
        const primary = primaryFromClientData(clientData);
        const country = clientData.altCountryIso2
            ? countryForIso(clientData.altCountryIso2)
            : (clientData.altPhoneE164 ? countryForPhoneValue(clientData.altPhoneE164, primary.countryIso2 || 'GH') : countryForIso(primary.countryIso2 || 'GH'));
        const candidates = [
            clientData.altPhoneE164,
            clientData.altLegacyPhone,
            clientData.Tel_Number_Alt,
            clientData.secondaryPhone,
            clientData.Secondary_Phone,
            clientData.altPhoneNational
        ];
        for (const candidate of candidates) {
            const raw = String(candidate || '').trim();
            if (!raw) continue;
            const normalized = normalize(country.iso2, raw);
            if (normalized.valid) return { ...normalized, hasValue: true, localValue: normalized.legacyPhone || raw };
        }
        return {
            hasValue: false,
            countryIso2: country.iso2,
            countryCallingCode: country.callingCode,
            phoneNational: '',
            phoneE164: '',
            phoneAliases: [],
            legacyPhone: '',
            localValue: '',
            valid: true,
            error: ''
        };
    }

    function primaryProfileFields(phoneInfo) {
        return {
            phone: phoneInfo.legacyPhone,
            countryIso2: phoneInfo.countryIso2,
            countryCallingCode: phoneInfo.countryCallingCode,
            phoneNational: phoneInfo.phoneNational,
            phoneE164: phoneInfo.phoneE164,
            phoneAliases: phoneInfo.phoneAliases,
            legacyPhone: phoneInfo.legacyPhone
        };
    }

    function primaryMasterFields(phoneInfo) {
        return {
            Tel_Number: phoneInfo.legacyPhone,
            countryIso2: phoneInfo.countryIso2,
            countryCallingCode: phoneInfo.countryCallingCode,
            phoneNational: phoneInfo.phoneNational,
            phoneE164: phoneInfo.phoneE164,
            phoneAliases: phoneInfo.phoneAliases,
            legacyPhone: phoneInfo.legacyPhone
        };
    }

    function alternativeProfileFields(altInfo) {
        if (!altInfo || !altInfo.hasValue) {
            return {
                secondaryPhone: '',
                Secondary_Phone: '',
                Tel_Number_Alt: '',
                altCountryIso2: '',
                altCountryCallingCode: '',
                altPhoneNational: '',
                altPhoneE164: '',
                altPhoneAliases: [],
                altLegacyPhone: ''
            };
        }
        return {
            secondaryPhone: altInfo.legacyPhone,
            Secondary_Phone: altInfo.legacyPhone,
            Tel_Number_Alt: altInfo.legacyPhone,
            altCountryIso2: altInfo.countryIso2,
            altCountryCallingCode: altInfo.countryCallingCode,
            altPhoneNational: altInfo.phoneNational,
            altPhoneE164: altInfo.phoneE164,
            altPhoneAliases: altInfo.phoneAliases,
            altLegacyPhone: altInfo.legacyPhone
        };
    }

    function alternativeFirestoreFields(altInfo) {
        return alternativeProfileFields(altInfo);
    }

    function legacyFromClientData(clientData) {
        const normalized = primaryFromClientData(clientData || {});
        if (normalized.valid && normalized.legacyPhone) return normalized.legacyPhone;
        const raw = String(clientData?.phone || clientData?.Tel_Number || clientData?.legacyPhone || clientData?.clientPhone || '').trim();
        return raw.startsWith('+') ? compactDigits(raw) : raw.replace(/\D/g, '');
    }

    function hydrateClientProfile(clientData) {
        const base = { ...(clientData || {}) };
        const normalized = primaryFromClientData(base);
        if (!normalized.valid || !normalized.legacyPhone) return base;
        return { ...base, ...primaryProfileFields(normalized) };
    }

    function populateCountrySelect(select) {
        if (!select) return;
        const selected = select.value || select.getAttribute('data-selected-country') || 'GH';
        select.innerHTML = countryList.map(country => `<option value="${country.iso2}">${country.name} (${country.callingCode})</option>`).join('');
        select.value = countryForIso(selected).iso2;
    }

    function setControlValue(id, value) {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = value || '';
        el.setAttribute('value', value || '');
    }

    function syncCallingCode(selectId, codeId) {
        const country = countryForIso(document.getElementById(selectId)?.value || 'GH');
        setControlValue(codeId, country.callingCode);
    }

    function syncPrimaryCallingCode(prefix) {
        syncCallingCode(`${prefix}_country`, `${prefix}_callingCode`);
    }

    function syncAccountAlternativeCallingCode() {
        syncCallingCode('acct_altCountry', 'acct_altCallingCode');
    }

    function setPrimaryCountry(prefix, countryIso2) {
        const select = document.getElementById(`${prefix}_country`);
        if (!select) return;
        populateCountrySelect(select);
        select.value = countryForIso(countryIso2 || 'GH').iso2;
        syncPrimaryCallingCode(prefix);
        if (prefix === 'acct' && !phoneState.acctAltManual) setAccountAlternativeCountry(select.value, false);
    }

    function setAccountAlternativeCountry(countryIso2, markManual) {
        const select = document.getElementById('acct_altCountry');
        if (!select) return;
        populateCountrySelect(select);
        select.value = countryForIso(countryIso2 || document.getElementById('acct_country')?.value || 'GH').iso2;
        if (markManual) phoneState.acctAltManual = true;
        syncAccountAlternativeCallingCode();
    }

    function wirePrimary(prefix) {
        const select = document.getElementById(`${prefix}_country`);
        if (!select) return;
        populateCountrySelect(select);
        if (!select.value) select.value = 'GH';
        if (select.dataset.bkPhoneWired !== '1') {
            select.dataset.bkPhoneWired = '1';
            select.addEventListener('change', () => {
                syncPrimaryCallingCode(prefix);
                if (prefix === 'acct' && !phoneState.acctAltManual) setAccountAlternativeCountry(select.value, false);
            });
        }
        syncPrimaryCallingCode(prefix);
    }

    function wirePhoneControls() {
        ['prof', 'guest', 'acct'].forEach(wirePrimary);
        const altSelect = document.getElementById('acct_altCountry');
        if (altSelect) {
            populateCountrySelect(altSelect);
            if (!altSelect.value) altSelect.value = document.getElementById('acct_country')?.value || 'GH';
            if (altSelect.dataset.bkPhoneWired !== '1') {
                altSelect.dataset.bkPhoneWired = '1';
                altSelect.addEventListener('change', () => {
                    phoneState.acctAltManual = true;
                    syncAccountAlternativeCallingCode();
                });
            }
            syncAccountAlternativeCallingCode();
        }
    }

    function readPrimary(prefix) {
        wirePrimary(prefix);
        const countryIso2 = document.getElementById(`${prefix}_country`)?.value || 'GH';
        const localValue = document.getElementById(`${prefix}_phone`)?.value || '';
        return normalize(countryIso2, localValue);
    }

    function readAccountAlternative() {
        wirePhoneControls();
        const countryIso2 = document.getElementById('acct_altCountry')?.value || document.getElementById('acct_country')?.value || 'GH';
        const localValue = document.getElementById('acct_secondaryPhone')?.value || '';
        if (!compactDigits(localValue)) return alternativeFromClientData({ altCountryIso2: countryIso2 });
        return { ...normalize(countryIso2, localValue), hasValue: true };
    }

    function fillPrimaryForm(prefix, clientData) {
        const normalized = primaryFromClientData(clientData || {});
        setPrimaryCountry(prefix, normalized.countryIso2 || 'GH');
        setControlValue(`${prefix}_phone`, normalized.localValue || normalized.legacyPhone || '');
    }

    function fillAccountAlternative(clientData) {
        const alt = alternativeFromClientData(clientData || {});
        phoneState.acctAltManual = !!(alt.hasValue || clientData?.altCountryIso2 || clientData?.altPhoneE164 || clientData?.altLegacyPhone);
        setAccountAlternativeCountry(alt.countryIso2 || document.getElementById('acct_country')?.value || 'GH', phoneState.acctAltManual);
        setControlValue('acct_secondaryPhone', alt.localValue || alt.legacyPhone || '');
    }

    window.bkPhoneCountries = countryList.slice();
    window.bkPhoneNormalize = normalize;
    window.bkPhoneNormalizeFlexible = normalizeFlexible;
    window.bkPhoneCountryForIso = countryForIso;
    window.bkPhoneClientMatchesSearch = clientMatchesSearch;
    window.bkPhoneFindDuplicateClient = findDuplicateClient;
    window.bkPhoneDuplicateMatchesLegacy = duplicateMatchesLegacy;
    window.bkPhonePrimaryFromClientData = primaryFromClientData;
    window.bkPhoneAlternativeFromClientData = alternativeFromClientData;
    window.bkPhoneLegacyFromClientData = legacyFromClientData;
    window.bkPhoneHydrateClientProfile = hydrateClientProfile;
    window.bkPhonePrimaryFields = primaryProfileFields;
    window.bkPhonePrimaryMasterFields = primaryMasterFields;
    window.bkPhoneAlternativeProfileFields = alternativeProfileFields;
    window.bkPhoneAlternativeFirestoreFields = alternativeFirestoreFields;
    window.bkPhoneWireControls = wirePhoneControls;
    window.bkPhoneReadPrimary = readPrimary;
    window.bkPhoneReadAccountAlternative = readAccountAlternative;
    window.bkPhoneFillPrimaryForm = fillPrimaryForm;
    window.bkPhoneFillAccountAlternative = fillAccountAlternative;
    window.bkPhoneSetCountry = setPrimaryCountry;
    window.bkPhoneSetAccountAlternativeCountry = setAccountAlternativeCountry;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wirePhoneControls);
    else wirePhoneControls();
})();
// -- END THURAYA Client international phone capture --

// ── Screen navigation ────────────────────────────────────

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => {
        s.classList.remove('active');
        s.style.display = 'none';
    });
    const target = document.getElementById(id);
    if (target) {
        target.style.display = 'flex';
        requestAnimationFrame(() => target.classList.add('active'));
    }
    setTimeout(() => {
        if (typeof bk_placeFloatingSignOut === 'function') bk_placeFloatingSignOut(target);
        bk_finalSyncCTAs();
    }, 80);
}

function goToStep(id) {
    _screenHistory.push(id);
    showScreen(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.goBack = function() {
    if (_screenHistory.length > 1) {
        _screenHistory.pop();
        const prev = _screenHistory[_screenHistory.length - 1];
        showScreen(prev);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
};

// ── Toast ─────────────────────────────────────────────────

function toast(msg, type = 'info', duration = 4000) {
    let container = document.getElementById('bk_toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'bk_toastContainer';
        container.style.cssText = `
            position:fixed; bottom:24px; left:50%; transform:translateX(-50%);
            z-index:99999; display:flex; flex-direction:column; gap:8px;
            pointer-events:none; width:90%; max-width:380px;`;
        document.body.appendChild(container);
    }
    const colors = { success:'#27ae60', error:'#c0392b', info:'#2980b9', warning:'#f39c12' };
    const t = document.createElement('div');
    t.style.cssText = `
        background:${colors[type]||colors.info}; color:white;
        padding:12px 16px; border-radius:10px; font-size:0.875rem;
        font-family:var(--font-sans); box-shadow:0 4px 16px rgba(0,0,0,0.18);
        pointer-events:auto; animation:toastIn 0.3s ease;`;
    t.textContent = msg;
    const style = document.createElement('style');
    style.textContent = '@keyframes toastIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}';
    document.head.appendChild(style);
    container.appendChild(t);
    if (duration > 0) setTimeout(() => t.remove(), duration);
}

// ── Button loading ────────────────────────────────────────

function setBtnLoading(btn, loading, originalText) {
    if (!btn) return;
    const textEl = btn.querySelector('.btn-text') || btn;
    if (loading) {
        btn.disabled = true;
        btn.classList.add('loading');
        if (textEl !== btn) textEl.textContent = '';
    } else {
        btn.disabled = false;
        btn.classList.remove('loading');
        if (textEl !== btn && originalText) textEl.textContent = originalText;
    }
}

// ── Tax engine ────────────────────────────────────────────

function applyTaxes(listedTotal) {
    return ThurayaClientTax.calculate([{ amount: listedTotal }], bk_requireTaxPolicy());
}

function bk_requireTaxPolicy() {
    if (!bk_taxPolicy) throw new Error('Pricing is unavailable. Please try again when tax settings are available.');
    return bk_taxPolicy;
}

function bk_assertTaxPolicy(policy) {
    if (JSON.stringify(bk_requireTaxPolicy()) !== JSON.stringify(policy)) {
        throw new Error('Pricing settings changed. Please review your booking again.');
    }
}

function bk_assertCurrentQuote(quote, services, promo = null) {
    bk_assertTaxPolicy(quote.financialPolicySnapshot);
    if (JSON.stringify(bk_priceSelection(services, promo)) !== JSON.stringify(quote)) {
        throw new Error('Pricing selection changed. Please review your booking again.');
    }
}

function bk_selectedUnitPrice(selected) {
    const menu = bk_findMenuItemForSnapshot(selected);
    const price = ThurayaClientTax.money(bk_snapshotFirstPresent(menu, ['price', 'priceGHC', 'unitPrice', 'amount'], selected.price));
    if (selected.price !== undefined && ThurayaClientTax.money(selected.price) !== price) {
        throw new Error('Service price changed. Please select the service again.');
    }
    return price;
}

function bk_priceSelection(services, promo = null) {
    if (services===bk_selectedServices&&bk_menuExperience==='curate')bk_assertCuratedSelection(services,bk_menuServices);
    const policy = bk_requireTaxPolicy();
    const lines = services.map((item, index) => {
        const quantity = Number(item.qty ?? item.quantity ?? 1);
        if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Invalid service quantity.');
        return { amount: bk_selectedUnitPrice(item) * quantity, id: item.id || item.serviceId || String(index) };
    });
    const quote = ThurayaClientTax.calculate(lines, policy);
    quote.serviceLineItems = services.map((item, index) => bk_buildServiceSnapshot(item, {
        financialLine: quote.lines[index], pricingMode: quote.pricingMode
    }));
    let discount = 0;
    if (promo) {
        discount = Math.min(quote.grandTotal, promo.type === 'percent'
            ? ThurayaClientTax.percentage(quote.grandTotal, promo.value) : ThurayaClientTax.money(promo.value));
    }
    return { ...quote, discountAmount: discount,
        finalTotal: (ThurayaClientTax.minor(quote.grandTotal) - ThurayaClientTax.minor(discount)) / 100 };
}

function bk_bookingFinancialFields(quote, snapshotSource) {
    return {
        pricingMode: quote.pricingMode, taxPricingMode: quote.pricingMode,
        financialPolicySnapshot: quote.financialPolicySnapshot,
        grossServiceValue: quote.grandTotal, grandTotal: quote.grandTotal,
        finalTotal: quote.finalTotal, finalServiceGross: quote.finalTotal,
        bookedPrice: quote.basePrice, serviceSubtotal: quote.basePrice, taxableSubtotal: quote.basePrice,
        taxTotal: quote.taxTotal, taxBreakdown: JSON.stringify(quote.taxLines),
        serviceLineItems: quote.serviceLineItems.map(row => ({ ...row, snapshotSource })),
        amountDue: quote.finalTotal, totalGHC: quote.finalTotal,
        memberServiceTotal: quote.finalTotal, payableShare: quote.finalTotal
    };
}

function bk_snapshotFirstPresent(source, keys, fallback = '') {
    source = source || {};
    for (const key of keys) {
        const value = source[key];
        if (value !== undefined && value !== null && String(value).trim() !== '') return value;
    }
    return fallback;
}

function bk_snapshotNumber(value, fallback = 0) {
    const n = Number(String(value ?? '').replace(/[^0-9.\-]/g, ''));
    return Number.isFinite(n) ? n : fallback;
}

function bk_snapshotTimestamp(value) {
    if (!value) return '';
    try {
        if (typeof value.toDate === 'function') return value.toDate().toISOString();
        if (value instanceof Date) return value.toISOString();
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
    } catch (e) {
        return String(value || '');
    }
}

function bk_findMenuItemForSnapshot(selected = {}) {
    const selectedId = String(selected.id || selected.menuItemId || selected.serviceId || '').trim();
    const sources = [
        ...(Array.isArray(window.bk_menuServices) ? window.bk_menuServices : []),
        ...(Array.isArray(window.THURAYA_GROUP_MENU_V2_CACHE) ? window.THURAYA_GROUP_MENU_V2_CACHE : [])
    ];
    return sources.find(item => String(item?.id || '') === selectedId) || selected || {};
}

function bk_buildServiceSnapshot(selected = {}, options = {}) {
    const menuItem = bk_findMenuItemForSnapshot(selected);
    const quantity = Math.max(1, parseInt(selected.qty ?? selected.quantity ?? 1, 10) || 1);
    const unitPrice = bk_selectedUnitPrice(selected);
    const duration = parseInt(bk_snapshotNumber(
        bk_snapshotFirstPresent(menuItem, ['duration', 'durationMins', 'minutes'], selected.dur),
        bk_snapshotNumber(selected.dur, 0)
    ), 10) || 0;
    const lineListedSubtotal = unitPrice * quantity;
    const financialLine = options.financialLine || applyTaxes(lineListedSubtotal).lines[0];
    const name = String(
        bk_snapshotFirstPresent(menuItem, ['serviceName', 'name', 'displayName', 'Service Name'], selected.name || 'Service')
    ).trim() || 'Service';
    const menuId = String(menuItem.id || selected.id || selected.menuItemId || selected.serviceId || '').trim();

    return {
        menuItemId: menuId,
        serviceId: String(bk_snapshotFirstPresent(menuItem, ['serviceId'], menuId)),
        serviceName: name,
        quantity,
        unitPriceAtBooking: Number(unitPrice.toFixed(2)),
        durationAtBooking: duration,
        menuUpdatedAtAtBooking: bk_snapshotTimestamp(bk_snapshotFirstPresent(menuItem, ['updatedAt', 'Last_Updated', 'lastUpdated', 'menuUpdatedAt'], '')),
        menuVersionAtBooking: String(bk_snapshotFirstPresent(menuItem, ['menuVersion', 'version', 'schemaVersion'], '')),
        priceMode: options.pricingMode || bk_requireTaxPolicy().pricingMode,
        lineSubtotal: financialLine.net,
        taxAmount: financialLine.tax,
        lineTotal: financialLine.gross,
        taxBreakdown: financialLine.taxLines,
        snapshotSource: String(options.snapshotSource || selected.snapshotSource || 'client_app')
    };
}

window.thBuildClientServiceSnapshot = bk_buildServiceSnapshot;
window.thBuildClientServiceSnapshots = function thBuildClientServiceSnapshots(selectedServices = [], options = {}) {
    return bk_priceSelection(selectedServices).serviceLineItems.map(row => ({ ...row,
        snapshotSource: options.snapshotSource || row.snapshotSource }));
};

window.thClientServiceSnapshotTotals = function thClientServiceSnapshotTotals(serviceLineItems = []) {
    const rows = Array.isArray(serviceLineItems) ? serviceLineItems : [];
    const serviceSubtotal = rows.reduce((sum, row) => sum + bk_snapshotNumber(row?.lineSubtotal, 0), 0);
    const taxTotal = rows.reduce((sum, row) => sum + bk_snapshotNumber(row?.taxAmount, 0), 0);
    return {
        serviceSubtotal: Number(serviceSubtotal.toFixed(2)),
        taxTotal: Number(taxTotal.toFixed(2)),
        grandTotal: Number((serviceSubtotal + taxTotal).toFixed(2))
    };
}

// ── Init & Auth ───────────────────────────────────────────

function bk_signedClientProfile(profile) {
    const name = String(profile.name || profile.fullName ||
        [profile.Forename, profile.Surname].filter(Boolean).join(' ')).trim();
    const dob = profile.dob || profile.Date_Of_Birth || profile.dateOfBirth || '';
    const phone = window.bkPhonePrimaryFromClientData({...profile, phone: profile.phone || profile.tel});
    return {
        data: {...profile, ...(phone.valid ? window.bkPhonePrimaryFields(phone) : {}), name, dob},
        complete: !!name && phone.valid && !!String(dob).trim()
    };
}

async function bk_profileAuthProvider(user) {
    const {signInProvider} = await user.getIdTokenResult();
    if (auth.currentUser !== user) throw Error('Sign-in changed. Please try again.');
    if (signInProvider === 'google.com') return 'google';
    if (signInProvider === 'password') return 'password';
    throw Error('Please sign in with Google or email before saving your profile.');
}

document.addEventListener('DOMContentLoaded', () => {
    const dateEl = document.getElementById('bk_date');
    if (dateEl) { dateEl.min = todayStr; dateEl.value = dateEl.value && dateEl.value < todayStr ? todayStr : dateEl.value; }

    loadTaxConfig();
    loadMenu();

    auth.onAuthStateChanged(async user => {
        if (user?.email) {
            bk_currentUser = user;
            bk_clientProfile = null;
            bk_isGuest = false;
            try {
                const doc = await db.collection('Client_Users').doc(user.email.toLowerCase()).get();
                if (auth.currentUser !== user) return;
                if (doc.exists) {
                    const {data, complete} = bk_signedClientProfile(doc.data() || {});
                    bk_clientProfile = data;

                    loadTechs();
                    bk_afterClientEntry();

                    if (!complete) {
                        const nameEl = document.getElementById('prof_name');
                        const phoneEl = document.getElementById('prof_phone');
                        const emailEl = document.getElementById('prof_email');
                        const genderEl = document.getElementById('prof_gender');
                        const dobEl = document.getElementById('prof_dob');

                        if (nameEl && !nameEl.value) nameEl.value = bk_clientProfile.name || user.displayName || '';
                        if (window.bkPhoneFillPrimaryForm) window.bkPhoneFillPrimaryForm('prof', bk_clientProfile);
                        else if (phoneEl && !phoneEl.value) phoneEl.value = bk_clientProfile.phone || bk_clientProfile.Tel_Number || '';
                        if (emailEl) emailEl.value = user.email || bk_clientProfile.email || '';
                        if (genderEl && bk_clientProfile.gender && !genderEl.value) genderEl.value = bk_clientProfile.gender;
                        if (dobEl && !dobEl.value) dobEl.value = bk_clientProfile.dob || bk_clientProfile.Date_Of_Birth || '';

                        goToStep('screen-profile');
                        toast('Please complete your profile before booking.', 'info');
                        return;
                    }

                    // Returning users with complete profiles go to booking mode.
                    goToStep('screen-booking-mode');
                    const bar = document.getElementById('bk_stickyBar');
                    if (bar) bar.style.display = 'none';
                } else {
                    document.getElementById('prof_email').value = user.email || '';
                    document.getElementById('prof_name').value  = user.displayName || '';
                    if (window.bkPhoneSetCountry) window.bkPhoneSetCountry('prof', 'GH');
                    goToStep('screen-profile');
                }
            } catch (e) {
                if (auth.currentUser === user) toast('Could not load your profile. Please try again.', 'error');
            }
        } else {
            bk_currentUser   = null;
            bk_clientProfile = null;
            bk_showFloatingSignOut(false);
            showScreen('screen-welcome');
        }
    });

    document.getElementById('btnGoogleSignIn').addEventListener('click', signInWithGoogle);
    document.getElementById('btnSaveProfile').addEventListener('click', saveProfile);
    document.getElementById('btnSaveGuest').addEventListener('click', saveGuestProfile);
});

async function signInWithGoogle() {
    const btn = document.getElementById('btnGoogleSignIn');
    setBtnLoading(btn, true);
    try {
        await auth.signInWithPopup(googleProvider);
    } catch (e) {
        setBtnLoading(btn, false, undefined);
        const authCode = e && typeof e.code === 'string' && /^auth\/[a-z0-9-]+$/.test(e.code)
            ? e.code : 'auth/unknown-error';
        console.warn('THURAYA Google sign-in failed:', authCode);
        const errEl = document.getElementById('welcomeError');
        if (errEl) { errEl.textContent = 'Sign-in failed. Please try again.'; errEl.style.display = 'block'; }
    }
}

// ── Guest flow ────────────────────────────────────────────

window.continueAsGuest = function() {
    bk_isGuest = true;
    _screenHistory.push('screen-guest');
    showScreen('screen-guest');
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

async function saveGuestProfile() {
    const btn    = document.getElementById('btnSaveGuest');
    const name   = document.getElementById('guest_name').value.trim();
    const phoneInfo = window.bkPhoneReadPrimary ? window.bkPhoneReadPrimary('guest') : null;
    const phone  = phoneInfo?.legacyPhone || document.getElementById('guest_phone').value.replace(/\D/g, '');
    const gender = document.getElementById('guest_gender').value;

    if (!name) { toast('Please enter your full name.', 'warning'); return; }
    if (!phoneInfo || !phoneInfo.valid || !phone) { toast(phoneInfo?.error || 'Please enter a valid phone number.', 'warning'); return; }

    setBtnLoading(btn, true, 'Continue to Book');
    try {
        const duplicateClient = window.bkPhoneFindDuplicateClient ? await window.bkPhoneFindDuplicateClient(phoneInfo) : null;
        if (duplicateClient && window.bkPhoneDuplicateMatchesLegacy && !window.bkPhoneDuplicateMatchesLegacy(duplicateClient, phone)) {
            toast('This phone number already belongs to an existing THURAYA client. Please sign in or contact THURAYA.', 'warning');
            return;
        }

        bk_clientProfile = {
            name,
            gender,
            email: '',
            isGuest: true,
            ...(window.bkPhonePrimaryFields ? window.bkPhonePrimaryFields(phoneInfo) : { phone })
        };

        await db.collection('Clients').doc(phone).set({
            Forename:     name.split(' ')[0] || name,
            Surname:      name.split(' ').slice(1).join(' ') || '',
            ...(window.bkPhonePrimaryMasterFields ? window.bkPhonePrimaryMasterFields(phoneInfo) : { Tel_Number: phone }),
            Gender:       gender,
            Last_Updated: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        loadTechs();
        bk_afterClientEntry();
        // -- EDIT 2: guests go to mode select after saving details --
        goToStep('screen-booking-mode');
        const bar2 = document.getElementById('bk_stickyBar');
        if (bar2) bar2.style.display = 'none';
    } catch (e) {
        toast('Could not save details: ' + e.message, 'error');
    } finally {
        setBtnLoading(btn, false, 'Continue to Book');
    }
}

// ── Profile Setup ─────────────────────────────────────────

async function saveProfile() {
    const btn    = document.getElementById('btnSaveProfile');
    if (btn.disabled) return;
    const user   = auth.currentUser;
    const email  = user?.email?.toLowerCase();
    if (!email) { toast('Please sign in before saving your profile.', 'warning'); return; }
    const name   = document.getElementById('prof_name').value.trim();
    const phoneInfo = window.bkPhoneReadPrimary ? window.bkPhoneReadPrimary('prof') : null;
    const phone  = phoneInfo?.legacyPhone || document.getElementById('prof_phone').value.replace(/\D/g, '');
    const gender = document.getElementById('prof_gender').value;
    const dob    = document.getElementById('prof_dob')?.value || '';
    if (!name) { toast('Please enter your full name.', 'warning'); return; }
    if (!phoneInfo || !phoneInfo.valid || !phone) { toast(phoneInfo?.error || 'Please enter a valid phone number.', 'warning'); return; }
    if (!dob) { toast('Please enter your date of birth.', 'warning'); return; }

    setBtnLoading(btn, true, 'Save & Continue');
    try {
        const duplicateClient = window.bkPhoneFindDuplicateClient ? await window.bkPhoneFindDuplicateClient(phoneInfo) : null;
        if (duplicateClient && window.bkPhoneDuplicateMatchesLegacy && !window.bkPhoneDuplicateMatchesLegacy(duplicateClient, phone)) {
            toast('This phone number already belongs to an existing THURAYA client. Please contact THURAYA.', 'warning');
            return;
        }

        const authProvider = await bk_profileAuthProvider(user);
        const profileRef = db.collection('Client_Users').doc(email);
        const existing = (await profileRef.get()).data() || {};
        if (auth.currentUser !== user) return;
        const fields = firebase.firestore.FieldValue;
        const profile = {
            name,
            gender,
            dob,
            email,
            ...(window.bkPhonePrimaryFields ? window.bkPhonePrimaryFields(phoneInfo) : { phone }),
            authProvider,
            profileComplete: true,
            updatedAt: fields.serverTimestamp(),
            ...(existing.createdAt == null ? {createdAt: fields.serverTimestamp()} : {})
        };
        const batch = db.batch();
        batch.set(profileRef, profile, { merge: true });
        batch.set(db.collection('Clients').doc(phone), {
            Forename:    name.split(' ')[0] || name,
            Surname:     name.split(' ').slice(1).join(' ') || '',
            ...(window.bkPhonePrimaryMasterFields ? window.bkPhonePrimaryMasterFields(phoneInfo) : { Tel_Number: phone }),
            Email:       email,
            Gender:      gender,
            Date_Of_Birth: dob,
            Last_Updated: fields.serverTimestamp()
        }, { merge: true });
        await batch.commit();
        if (auth.currentUser !== user) return;
        bk_clientProfile = {...existing, ...profile};
        loadTechs();
        bk_afterClientEntry();
        // -- EDIT 3: new users go to mode select after profile save --
        goToStep('screen-booking-mode');
    } catch (e) {
        toast('Could not save profile: ' + e.message, 'error');
    } finally {
        setBtnLoading(btn, false, 'Save & Continue');
    }
}

// ── Load Tax Config ───────────────────────────────────────

function loadTaxConfig() {
    function accept(data) {
        bk_taxPolicy = null; bk_liveTaxes = []; bk_taxInclusive = null;
        try {
            bk_taxPolicy = ThurayaClientTax.read(data);
            bk_liveTaxes = bk_taxPolicy.rates;
            bk_taxInclusive = bk_taxPolicy.pricingMode === 'inclusive';
        } catch (e) { /* Financial entry points render unavailable and block commit. */ }
        if (document.getElementById('screen-confirm')?.classList.contains('active')) populateConfirmScreen();
        if (document.getElementById('screen-group-confirm')?.classList.contains('active') && typeof grp_populateConfirm === 'function') grp_populateConfirm();
    }
    try {
        return db.collection('Tax_Settings').doc('current_taxes').onSnapshot(
            doc => accept(doc.exists ? doc.data() : null), () => accept(null));
    } catch (error) { accept(null); return null; }
}

// ── Load Menu ────────────────────────────────────────────

const CATEGORY_ALIASES = {
    'I. HAND THERAPIES':  'I. HAND THERAPY RITUALS',
    'I. HAND THERAPIES ': 'I. HAND THERAPY RITUALS',
    'O FOOT THERAPY RITUALS': 'FOOT THERAPY RITUALS',
    'O ADD ONS & UPGRADES': 'ADD ONS & UPGRADES',
    'O HAND THERAPY & ENHANCEMENT RITUALS': 'HAND THERAPY & ENHANCEMENT RITUALS',
};
const TYPE_ORDER = { radio: 0, checkbox: 1, counter: 2 };
const MENU_MAIN_ORDER = {
    'FOOT THERAPY RITUALS': 10,
    'I. FOOT THERAPIES': 20,
    'ADD ONS & UPGRADES': 30,
    'HAND THERAPY & ENHANCEMENT RITUALS': 40,
    'I. HAND THERAPY RITUALS': 50,
    'II. PLEIADES STUDIO': 60,
    'NAIL ARCHITECTURE': 70,
    'DESIGNER CANVAS': 80,
    'EMBELLISHMENTS DRAWERS': 90,
};
function _cleanMenuText(v, fallback='Uncategorized') {
    return ((v || fallback) + '').trim().replace(/\s+/g, ' ');
}
function _normaliseCategory(cat) {
    const clean = _cleanMenuText(cat);
    return CATEGORY_ALIASES[clean] ?? CATEGORY_ALIASES[clean.toUpperCase()] ?? clean;
}
function _menuOrder(s, field, fallback=999) {
    const n = Number(s?.[field]);
    return Number.isFinite(n) ? n : fallback;
}
function _inferMainCategory(s, cat, dept) {
    if (s.mainCategory) return _normaliseCategory(s.mainCategory);
    const c = cat.toUpperCase();
    if (c.includes('FOOT')) return c.includes('ADD') ? 'ADD ONS & UPGRADES' : 'I. FOOT THERAPIES';
    if (c.includes('ADD') || c.includes('POLISH') || c.includes('FINISH')) return 'ADD ONS & UPGRADES';
    if (c.includes('PLEIADES')) return 'II. PLEIADES STUDIO';
    if (c.includes('NAIL ARCHITECTURE') || c.includes('ACRYLIC') || c.includes('GEL EXTENSION')) return 'NAIL ARCHITECTURE';
    if (c.includes('DESIGNER') || c.includes('ART')) return 'DESIGNER CANVAS';
    if (c.includes('EMBELLISH')) return 'EMBELLISHMENTS DRAWERS';
    return dept === 'Foot' ? 'I. FOOT THERAPIES' : 'I. HAND THERAPY RITUALS';
}
function _inferSubCategory(s, cat) {
    if (s.subCategory) return _cleanMenuText(s.subCategory);
    return cat;
}

function bk_normalizeMenuDept(value) {
    const raw = String(value || 'Hand').trim();
    const l = raw.toLowerCase();
    if (l.includes('both') || l.includes('hand & foot') || l.includes('hand/foot')) return 'Both';
    if (l.includes('foot') || l.includes('feet')) return 'Foot';
    return 'Hand';
}

// Client App restore guard:
// Menu_Settings_V2 may arrive from Staff App using either camelCase fields
// or the approved spreadsheet labels with spaces. Read both without changing UI/booking logic.
function bk_menuField(data = {}, keys = [], fallback = '') {
    for (const key of keys) {
        if (data[key] !== undefined && data[key] !== null && String(data[key]).trim() !== '') return data[key];
    }

    const compact = {};
    Object.keys(data || {}).forEach(k => {
        compact[String(k).toLowerCase().replace(/[^a-z0-9]/g, '')] = data[k];
    });

    for (const key of keys) {
        const ck = String(key).toLowerCase().replace(/[^a-z0-9]/g, '');
        if (compact[ck] !== undefined && compact[ck] !== null && String(compact[ck]).trim() !== '') return compact[ck];
    }

    return fallback;
}

function bk_menuNumber(value, fallback = 0) {
    const n = Number(String(value ?? '').replace(/[^0-9.\-]/g, ''));
    return Number.isFinite(n) ? n : fallback;
}

function bk_menuIsActive(data = {}) {
    const rawActive = bk_menuField(data, ['isActive', 'Is Active', 'active', 'Active'], '');
    if (rawActive !== '') {
        const a = String(rawActive).trim().toLowerCase();
        if (['false', 'no', '0', 'inactive', 'disabled', 'off'].includes(a)) return false;
    }

    const st = String(bk_menuField(data, ['status', 'Status'], 'active')).trim().toLowerCase();
    return !['inactive', 'disabled', 'off', 'false', 'no', '0', 'archived', 'deleted'].includes(st) &&
        window.ThurayaMenuHierarchy.available(data);
}

function bk_cleanMenuLabel(value, fallback = '') {
    return String(value ?? fallback)
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/^[•·\-–—]+\s*/g, '')
        .trim();
}

function bk_normalizeInputType(value, serviceName = '') {
    const raw = String(value || serviceName || '').trim().toLowerCase();
    if (raw.includes('counter') || raw.includes('quantity') || raw.includes('per_nail') || raw.includes('per nail') || raw.includes('unit') || raw.includes('per finger') || raw.includes('per toe')) return 'counter';
    if (raw.includes('checkbox') || raw.includes('multi') || raw.includes('add-on') || raw.includes('addon') || raw.includes('upgrade') || raw.includes('optional')) return 'checkbox';
    return 'radio';
}

function bk_normalizeV2MenuDoc(doc) {
    const d = doc.data() || {};
    const serviceName = bk_cleanMenuLabel(bk_menuField(d, ['serviceName', 'Service Name', 'name', 'displayName', 'Service'], 'Service'), 'Service');
    const serviceDescription = bk_cleanMenuLabel(bk_menuField(d, ['serviceDescription', 'Service Description', 'description', 'Description', 'desc'], ''));
    const dept = bk_normalizeMenuDept(bk_menuField(d, ['department', 'Department', 'appliesTo', 'dept', 'Therapy', 'Service Department'], 'Hand'));
    const sortOrder = bk_menuNumber(bk_menuField(d, ['sortOrder', 'Sort Order', 'priority', 'Priority', 'order', 'Order'], 999), 999);
    const price = bk_menuNumber(bk_menuField(d, ['price', 'Price', 'priceGHC', 'Price GHC', 'priceValue', 'unitPrice', 'amount'], 0), 0);
    const duration = Math.max(0, parseInt(bk_menuNumber(bk_menuField(d, ['duration', 'Duration', 'durationMins', 'Duration Mins', 'minutes', 'Minutes'], 0), 0), 10) || 0);
    const inputType = bk_normalizeInputType(bk_menuField(d, ['inputType', 'Input Type', 'selection', 'Selection Type'], ''), serviceName);
    const mainCategory = bk_cleanMenuLabel(bk_menuField(d, ['ritualGroup', 'Ritual Group', 'mainCategory', 'Main Category', 'mainMenu', 'Main Menu'], ''));
    const category = bk_cleanMenuLabel(bk_menuField(d, ['category', 'Category', 'subCategory', 'Sub Category', 'subMenu', 'Sub Menu', 'serviceType', 'Service Type'], 'General'), 'General');
    const subCategory = bk_cleanMenuLabel(bk_menuField(d, ['subCategory', 'Sub Category', 'category', 'Category', 'subMenu', 'Sub Menu'], category));

    return {
        ...d,
        id: doc.id,
        sourceCollection: 'Menu_Settings_V2',
        name: serviceName,
        displayName: d.displayName || serviceName,
        desc: serviceDescription,
        description: serviceDescription,
        serviceDescription,
        department: dept,
        appliesTo: dept,
        mainCategory,
        category,
        subCategory,
        serviceType: bk_cleanMenuLabel(bk_menuField(d, ['serviceType', 'Service Type'], '')),
        categoryDescription: bk_cleanMenuLabel(bk_menuField(d, ['categoryDescription', 'Category Description', 'subCategoryDescription', 'Sub Category Description'], '')),
        mainCategoryDescription: bk_cleanMenuLabel(bk_menuField(d, ['ritualGroupDescription', 'Ritual Group Description', 'mainCategoryDescription', 'Main Category Description'], '')),
        price,
        priceGHC: price,
        duration,
        inputType,
        sortOrder,
        order: sortOrder,
        status: bk_cleanMenuLabel(bk_menuField(d, ['status', 'Status'], 'Active'), 'Active'),
        isActive: bk_menuIsActive(d),
        tag: d.tag || 'None'
    };
}

function bk_publishMenuSyncState(services, source = 'Menu_Settings_V2') {
    const counts = (services || []).reduce((acc, s) => {
        const dept = bk_normalizeMenuDept(s.department || s.appliesTo);
        acc[dept] = (acc[dept] || 0) + 1;
        return acc;
    }, {});
    window.THURAYA_CLIENT_MENU_SYNC = {
        source,
        total: (services || []).length,
        hand: counts.Hand || 0,
        foot: counts.Foot || 0,
        both: counts.Both || 0,
        updatedAt: new Date().toISOString()
    };
    window.bk_menuServices = services || [];
    try {
        window.dispatchEvent(new CustomEvent('THURAYA_MENU_SETTINGS_V2_READY', {
            detail: { services: window.bk_menuServices, source, counts }
        }));
    } catch (e) {}
}

function bk_renderLoadedMenu(services, source = 'Menu_Settings_V2') {
    services.sort((a, b) =>
        th_v2DeptOrder(a.department || a.appliesTo) - th_v2DeptOrder(b.department || b.appliesTo) ||
        th_v2SortValue(a.sortOrder ?? a.order) - th_v2SortValue(b.sortOrder ?? b.order) ||
        th_v2TieBreak(a.mainCategory || a.ritualGroup || a.category, b.mainCategory || b.ritualGroup || b.category) ||
        th_v2TieBreak(a.subCategory || a.category || a.serviceType, b.subCategory || b.category || b.serviceType) ||
        th_v2TieBreak(a.name || a.serviceName, b.name || b.serviceName)
    );
    bk_menuServices = services.filter(bk_menuIsActive);
    bk_publishMenuSyncState(bk_menuServices, source);
    if (source === 'Menu_Settings_V2') th_v2PublishSortAudit(bk_menuServices);
    renderMenuForDept(bk_selectedDept);
}

function loadMenu() {
    const container = document.getElementById('bk_serviceMenu');

    db.collection('Menu_Settings_V2').onSnapshot(snap => {
        const services = [];
        snap.forEach(doc => {
            const data = doc.data() || {};
            if (bk_menuIsActive(data)) services.push(bk_normalizeV2MenuDoc(doc));
        });

        if (services.length) {
            bk_renderLoadedMenu(services, 'Menu_Settings_V2');
            return;
        }

        bk_menuServices = [];
        bk_publishMenuSyncState([], 'Menu_Settings_V2');
        if (container) container.innerHTML =
            '<p style="text-align:center;color:var(--text-muted);padding:32px 0;">No active services found in Menu Settings V2.</p>';
    }, err => {
        console.error('Menu_Settings_V2 unavailable:', err);
        bk_menuServices = [];
        bk_publishMenuSyncState([], 'Menu_Settings_V2');
        const c = document.getElementById('bk_serviceMenu');
        if (c) c.innerHTML =
            `<p style="color:var(--error);text-align:center;padding:20px;">Could not load Menu Settings V2: ${err.message}</p>`;
    });
}

function renderMenuForDeptLegacy(dept) {
    const container = document.getElementById('bk_serviceMenu');
    if (!container) return;

    /*
      Accordion service menu — Option B:
      - all sections collapsed by default
      - multiple sections can stay open
      - individual menu follows the same category logic used by group booking
    */
    const aliases = {
        'I. HAND THERAPIES': 'I. HAND THERAPY RITUALS',
        'I. HAND THERAPIES ': 'I. HAND THERAPY RITUALS',
        'O FOOT THERAPY RITUALS': 'FOOT THERAPY RITUALS',
        'O ADD ONS & UPGRADES': 'ADD ONS & UPGRADES',
        'O HAND THERAPY & ENHANCEMENT RITUALS': 'HAND THERAPY & ENHANCEMENT RITUALS'
    };

    const typeOrder = { radio: 0, checkbox: 1, counter: 2 };
    const dbData = { Hand: {}, Foot: {} };

    function cleanCategory(s) {
        let cat = (s.category || s.subCategory || s.mainCategory || 'Uncategorized');
        cat = String(cat).trim().replace(/\s+/g, ' ');
        return aliases[cat] || aliases[cat.toUpperCase()] || cat;
    }

    function addToDept(d, cat, service) {
        if (!dbData[d]) dbData[d] = {};
        if (!dbData[d][cat]) dbData[d][cat] = [];
        dbData[d][cat].push(service);
    }

    (bk_menuServices || []).forEach(s => {
        const cat = cleanCategory(s);
        const serviceDept = s.department || 'Hand';

        if (serviceDept === 'Both') {
            addToDept('Hand', cat, s);
            addToDept('Foot', cat, s);
        } else {
            addToDept(serviceDept, cat, s);
        }
    });

    Object.values(dbData).forEach(dObj => {
        Object.values(dObj).forEach(arr => {
            arr.sort((a, b) =>
                (typeOrder[a.inputType || 'radio'] ?? 1) - (typeOrder[b.inputType || 'radio'] ?? 1) ||
                (Number(a.sortOrder) || 999) - (Number(b.sortOrder) || 999) ||
                (Number(a.order) || 999) - (Number(b.order) || 999) ||
                (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
            );
        });
    });

    const romanMap = { I:1, II:2, III:3, IV:4, V:5, VI:6, VII:7, VIII:8, IX:9, X:10 };
    function sectionRank(cat) {
        const c = String(cat || '').trim();
        const upper = c.toUpperCase();

        const roman = upper.match(/^(I|II|III|IV|V|VI|VII|VIII|IX|X)\./);
        if (roman) return romanMap[roman[1]] || 50;

        const numeric = upper.match(/^(\d+)\./);
        if (numeric) return Number(numeric[1]);

        if (upper.includes('HAND THERAPY')) return 10;
        if (upper.includes('PLEIADES')) return 20;
        if (upper.includes('NAIL ARCHITECTURE')) return 30;
        if (upper.includes('DESIGNER')) return 40;
        if (upper.includes('EMBELLISH')) return 50;
        if (upper.includes('ADD')) return 80;
        if (upper.includes('FINISH')) return 85;
        if (upper.includes('FOOT')) return 10;

        return 99;
    }

    function helperText(cat, items) {
        const upper = String(cat || '').toUpperCase();
        const count = items.length;
        if (upper.includes('ADD') || upper.includes('UPGRADE') || upper.includes('EMBELLISH') || upper.includes('DESIGNER')) {
            return `Enhancements · optional · ${count} option${count === 1 ? '' : 's'}`;
        }
        if (items.some(s => (s.inputType || 'radio') !== 'radio')) {
            return `Choose your ritual · optional add-ons available · ${count} option${count === 1 ? '' : 's'}`;
        }
        return `Core treatments · choose one · ${count} option${count === 1 ? '' : 's'}`;
    }

    function footDisplayTitle(cat) {
        return String(cat || '')
            .replace(/^\s*[A-Z]\.\s*/i, '')
            .replace(/^\s*(I|II|III|IV|V|VI|VII|VIII|IX|X)\.\s*/i, '')
            .replace(/^\s*\d+\.\s*/, '')
            .trim();
    }

    function footPriority(cat) {
        const c = footDisplayTitle(cat).toUpperCase();
        if (c.includes('FOUNDATION')) return 10;
        if (c.includes('URBAN EXPRESS')) return 20;
        if (c.includes('MEDI') || c.includes('CLEANSE')) return 30;
        if (c.includes('FINISHING INDULGENCE')) return 40;
        if (c.includes('POLISH') || c.includes('FINISH')) return 50;
        return 999;
    }

    const sortedCats = Object.keys(dbData[dept] || {}).sort((a, b) => {
        if (dept === 'Foot') {
            const ap = footPriority(a);
            const bp = footPriority(b);
            if (ap !== bp) return ap - bp;
            return footDisplayTitle(a).localeCompare(footDisplayTitle(b), undefined, { numeric: true, sensitivity: 'base' });
        }
        const ar = sectionRank(a);
        const br = sectionRank(b);
        if (ar !== br) return ar - br;
        return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });

    if (!sortedCats.length) {
        container.innerHTML =
            '<p style="text-align:center;color:var(--text-muted);padding:32px 0;">No services available for this category.</p>';
        updateBreakdown();
        return;
    }

    let html = '';

    sortedCats.forEach((cat, index) => {
        const items = dbData[dept][cat] || [];
        const singles = items.filter(s => (s.inputType || 'radio') === 'radio');
        const multis = items.filter(s => (s.inputType || 'radio') !== 'radio');
        const sectionId = `bk_menu_section_${dept}_${index}`;
        const displayCat = dept === 'Foot' ? footDisplayTitle(cat) : cat;
        const helper = helperText(displayCat, items);

        html += `
            <div class="thuraya-accordion-section" data-category="${cat}">
                <button type="button" class="thuraya-accordion-head" aria-expanded="false" aria-controls="${sectionId}" onclick="bk_toggleMenuSection(this)">
                    <span class="thuraya-accordion-title-wrap">
                        <span class="thuraya-accordion-title">${displayCat}</span>
                        <span class="thuraya-accordion-meta">${helper}</span>
                    </span>
                    <span class="thuraya-accordion-chevron">›</span>
                </button>
                <div class="thuraya-accordion-body" id="${sectionId}">
                    <div class="thuraya-accordion-inner">`;

        if (singles.length && multis.length) {
            html += `<div class="menu-subgroup-label">Choose your ritual <span>— select one</span></div>`;
            singles.forEach(s => { html += _buildCard(s, dept); });

            html += `<div class="menu-subgroup-divider"></div>
                     <div class="menu-subgroup-label">Enhancements &amp; Add-ons <span>— select any</span></div>`;
            multis.forEach(s => { html += _buildCard(s, dept); });
        } else {
            items.forEach(s => { html += _buildCard(s, dept); });
        }

        html += `
                    </div>
                </div>
            </div>`;
    });

    container.innerHTML = html;

    // Restore selected state after render, and auto-open sections containing selected services.
    bk_selectedServices.forEach(sel => {
        const cb  = document.getElementById('bk_cb_'  + sel.id);
        const qty = document.getElementById('bk_qty_' + sel.id);
        if (cb) {
            cb.checked = true;
            const card = cb.closest('.service-card');
            card?.classList.add('selected');
            const section = cb.closest('.thuraya-accordion-section');
            if (section) {
                section.classList.add('open');
                const head = section.querySelector('.thuraya-accordion-head');
                if (head) head.setAttribute('aria-expanded', 'true');
            }
        }
        if (qty) {
            qty.value = sel.qty || 1;
            const section = qty.closest('.thuraya-accordion-section');
            if (section) {
                section.classList.add('open');
                const head = section.querySelector('.thuraya-accordion-head');
                if (head) head.setAttribute('aria-expanded', 'true');
            }
        }
    });

    setTimeout(bk_finalSyncCTAs, 60);
    updateBreakdown();
}



// ── THURAYA PRODUCTION MENU STRUCTURE — HAND THERAPY ─────
// Reference-approved structure: Category → Main Menu → Sub Menu → System Group → Service.
// This is UI/data rendering only. Booking selection still uses the existing bk_toggleCard / _buildCard flow.
const THURAYA_HAND_MENU_REFERENCE = [
  {
    key: 'hand-rituals',
    title: '1. Hand Therapies & Rituals',
    description: 'Restorative and grooming rituals designed for softness, balance, and refined presentation.',
    children: [
      { name: 'Youthful Touch — Hand Renewal', duration: 45, price: 220, inputType: 'radio', desc: 'A 45-minute hand renewal ritual for visible softness, care, and refined presentation.' },
      { name: 'Silken Restore — Hand Balance', duration: 30, price: 165, inputType: 'radio', desc: 'A 30-minute balancing hand treatment focused on hydration, comfort, and a smooth finish.' },
      { name: 'Precision Groom — Men', duration: 45, price: 220, inputType: 'radio', desc: 'A 45-minute grooming ritual designed for clean, confident, masculine hand care.' }
    ]
  },
  {
    key: 'luxe-addons',
    title: '2. Luxe Add Ons & Upgrades',
    description: 'Enhancements designed to elevate your base service with finishing indulgence and polish upgrades.',
    children: [
      {
        key: 'finishing-indulgences', title: 'A. Finishing Indulgences', description: 'Comfort-led upgrades that extend the ritual through massage, warmth, and restoration.',
        children: [
          { name: 'Lush Arm Sculpt Massage', price: 50, inputType: 'checkbox', desc: 'A sculpting arm massage add-on to soften tension and complete the hand ritual.' },
          { name: 'Paraffin Restoration Mask', price: 50, inputType: 'checkbox', desc: 'A warm paraffin mask to seal moisture and restore a supple hand feel.' },
          { name: 'Hot Stone Arm Massage', price: 80, inputType: 'checkbox', desc: 'A heated stone massage upgrade for deeper relaxation and premium finishing.' }
        ]
      },
      {
        key: 'polish-finish-luxe', title: 'B. Polish & Finish', description: 'Finishing options that refine the final look with polish, tip work, or chrome expression.',
        children: [
          { name: 'Gel Polish Upgrade', price: 60, inputType: 'checkbox', desc: 'A long-lasting gel polish finish added to your selected hand ritual.' },
          { name: 'French Tips', price: 105, inputType: 'checkbox', desc: 'A timeless tip finish for clean elegance and refined detail.' },
          { name: 'Chrome / Manicure', price: 180, inputType: 'checkbox', desc: 'A reflective chrome finish for a modern, high-impact manicure aesthetic.' }
        ]
      }
    ]
  },
  {
    key: 'pleiades-studio',
    title: '3. Pleiades Studio',
    description: 'Nail enhancements suite: extensions, layovers, brush-on systems, and design.',
    badge: 'Enhancement Suite',
    children: [
      {
        key: 'nail-architecture', title: 'A. Nail Architecture', description: 'Acrylic, Gel X extensions, brush-on gel, and structural systems designed to enhance form, durability, and aesthetic balance.',
        children: [
          {
            key: 'acrylic', title: 'A1. Acrylic', description: 'Classic acrylic enhancement system for durable structure, clean length, and refined shape.',
            children: [
              { name: 'Acrylic Full Set', displayName: 'Full Set', duration: 90, price: 300, inputType: 'radio', desc: 'A 90-minute full acrylic set for durable structure and polished presentation.' },
              { name: 'Acrylic Infill', displayName: 'Infill', duration: 60, price: 250, inputType: 'radio', desc: 'A 60-minute maintenance service to refresh growth and restore balance.' },
              { name: 'Acrylic Removal Only', displayName: 'Removal Only', duration: 45, price: 150, inputType: 'radio', desc: 'A 45-minute safe removal service for existing acrylic enhancements.' },
              { name: 'Acrylic Removal + New Set', displayName: 'Removal + New Set', duration: 120, price: 350, inputType: 'radio', desc: 'A 120-minute full refresh: removal followed by a new acrylic set.' }
            ]
          },
          {
            key: 'sculpt-acrylic', title: 'Sculpt Acrylic', description: 'Advanced sculpted acrylic structure for stronger shape control and an elevated enhancement finish.',
            children: [
              { name: 'Sculpt Acrylic Full Set', displayName: 'Full Set', duration: 105, price: 380, inputType: 'radio', desc: 'A 105-minute sculpted acrylic full set for advanced structure and shaping.' },
              { name: 'Sculpt Acrylic Infill', displayName: 'Infill', duration: 75, price: 280, inputType: 'radio', desc: 'A 75-minute sculpt acrylic maintenance service restoring shape and balance.' },
              { name: 'Sculpt Acrylic Removal + New Set', displayName: 'Removal + New Set', duration: 120, price: 460, inputType: 'radio', desc: 'A 120-minute sculpt acrylic refresh with removal and new structure.' }
            ]
          },
          {
            key: 'gel-systems', title: 'Gel Systems', description: 'Gel-based enhancement systems including Gel X, BIAB, and DuraGel for flexible or durable structure.',
            children: [
              { key: 'gel-x', title: 'A2. Gel X', description: 'Lightweight extension system offering flexibility, comfort, and a natural finish.', children: [
                { name: 'Gel X Polish Only', displayName: 'Polish Only', price: 145, inputType: 'radio', desc: 'A clean polish application on Gel X base for a refined finish.' },
                { name: 'Gel X Extensions', displayName: 'Extensions', price: 330, priceLabel: 'GHC300–360', inputType: 'radio', desc: 'Full-length Gel X extensions with seamless structure and natural feel.' },
                { name: 'Gel X Infill', displayName: 'Infill', price: 280, inputType: 'radio', desc: 'Maintenance service restoring structure, balance, and polish integrity.' },
                { name: 'Gel X Removal + New Set', displayName: 'Removal + New Set', price: 340, inputType: 'radio', desc: 'Complete removal followed by a fresh Gel X application.' }
              ]},
              { key: 'biab', title: 'A3. BIAB', description: 'Builder gel system focused on strength, natural overlays, and nail health.', children: [
                { name: 'BIAB Overlay', displayName: 'Overlay', price: 280, inputType: 'radio', desc: 'Strengthening overlay enhancing natural nail durability and structure.' },
                { name: 'BIAB Extensions', displayName: 'Extensions', price: 360, inputType: 'radio', desc: 'Structured builder gel extensions with a natural, balanced aesthetic.' },
                { name: 'BIAB Infill', displayName: 'Infill', price: 300, inputType: 'radio', desc: 'Refinement and balance restoration for an existing BIAB structure.' },
                { name: 'BIAB Removal + New Set', displayName: 'Removal + New Set', price: 420, inputType: 'radio', desc: 'Complete refresh with new BIAB structure and finish.' }
              ]},
              { key: 'duragel', title: 'A4. DuraGel', description: 'High-durability gel system designed for long-lasting strength and structure.', children: [
                { name: 'DuraGel Full Set', displayName: 'Full Set', price: 360, inputType: 'radio', desc: 'Full structured gel application designed for durable daily wear.' },
                { name: 'DuraGel Infill', displayName: 'Infill', price: 300, inputType: 'radio', desc: 'Maintenance and structural correction for an existing DuraGel set.' },
                { name: 'DuraGel Removal + New Set', displayName: 'Removal + New Set', price: 420, inputType: 'radio', desc: 'Complete removal followed by a new durable gel structure.' }
              ]}
            ]
          }
        ]
      },
      {
        key: 'polish-finish-pleiades', title: 'B. Polish & Finish', description: 'Finishing polish and styling options repeated within Pleiades Studio for enhancement clients.',
        children: [
          { name: 'Gel Polish Upgrade', price: 60, inputType: 'checkbox', desc: 'A durable polish upgrade for enhancement services requiring a finished color layer.' },
          { name: 'French Tips', price: 105, inputType: 'checkbox', desc: 'A refined tip style for enhancement sets requiring a timeless finish.' },
          { name: 'Chrome / Manicure', price: 180, inputType: 'checkbox', desc: 'A high-shine chrome or manicure finish for a statement enhancement look.' }
        ]
      },
      {
        key: 'design-canvas', title: 'C. Design Canvas', description: 'Design enhancement structure for creative nail artistry from minimal editorial detail to couture expression.',
        children: [
          { key: 'editorial-art', title: 'C1. Editorial Art', description: 'Visible design details for refined creative expression per nail.', children: [
            { name: 'Simple Art', price: 12, priceLabel: 'GHC12 / nail', inputType: 'counter', desc: 'Minimal editorial detailing for clean, elegant nail art accents.' },
            { name: 'Detailed Art', price: 18, priceLabel: 'GHC18 / nail', inputType: 'counter', desc: 'More intricate art work for expressive detail and elevated visual interest.' }
          ]},
          { key: 'couture-art', title: 'C2. Couture Art', description: 'Custom design direction for clients seeking a bespoke nail art concept.', children: [
            { name: 'Custom Design', price: 0, priceLabel: 'Consultation', inputType: 'checkbox', desc: 'Bespoke design work priced and planned after consultation based on detail and complexity.' }
          ]}
        ]
      },
      {
        key: 'embellishment-drawers', title: 'D. Embellishment Drawers', description: 'Dimensional and decorative embellishments that add texture, sparkle, and couture detail.',
        children: [
          { name: '3D Art', price: 15, inputType: 'counter', desc: 'Dimensional nail art elements for expressive sculptural detail.' },
          { name: 'Stones & Crystals', price: 10, inputType: 'counter', desc: 'Sparkle and crystal detailing added to selected nails for a luxury finish.' },
          { name: 'Metals / Pearls', price: 10, inputType: 'counter', desc: 'Metallic or pearl embellishments for refined decorative accents.' }
        ]
      }
    ]
  },
  {
    key: 'repairs',
    title: '4. Repairs',
    description: 'Maintenance and corrective services for durability, polish, and restoration.',
    children: [
      { name: 'Nail Repair', price: 25, inputType: 'checkbox', desc: 'Targeted correction to restore strength and visual balance to a damaged nail.' },
      { name: 'Stick-ons', price: 240, inputType: 'radio', desc: 'Quick enhancement set for a polished look with efficient application.' }
    ]
  }
];

function th_slug(value) {
    return String(value || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}
function th_norm(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function th_findServiceMatch(ref, placementKey, radioGroup) {
    const wanted = [ref.name, ref.displayName].filter(Boolean).map(th_norm);
    const match = (bk_menuServices || []).find(s =>
        wanted.includes(th_norm(s.name)) ||
        wanted.some(w => th_norm(s.name).includes(w) || w.includes(th_norm(s.name)))
    );

    // Staff App / Firebase values must win whenever a matching live service exists.
    // The reference structure remains only as the luxury display shell and fallback.
    const livePrice = match && match.price !== undefined && match.price !== null && match.price !== '' ? Number(match.price) : undefined;
    const liveDuration = match && match.duration !== undefined && match.duration !== null && match.duration !== '' ? Number(match.duration) : undefined;
    const liveDesc = match?.desc || match?.description || match?.serviceDescription;

    const merged = {
        ...ref,
        ...(match || {}),
        price: Number.isFinite(livePrice) ? livePrice : (Number(ref.price) || 0),
        duration: Number.isFinite(liveDuration) ? liveDuration : (Number(ref.duration) || 0),
        desc: liveDesc || ref.desc || '',
        inputType: match?.inputType || ref.inputType || 'radio',
        tag: match?.tag || ref.tag || '',
        priceLabel: match?.priceLabel || (Number.isFinite(livePrice) ? '' : (ref.priceLabel || ''))
    };

    // Keep approved client-facing labels such as "Full Set", while syncing the live values behind them.
    merged.name = ref.displayName || ref.name || match?.name || 'Service';

    // Keep a placement-safe ID so repeated reference sections do not collide visually/selection-wise.
    merged.id = `th_${placementKey}_${match?.id || th_slug(ref.name || ref.displayName)}`;
    merged.department = 'Hand';
    merged.status = match?.status || ref.status || 'Active';
    merged.radioGroup = radioGroup || `bk_ref_${placementKey}`;
    merged.liveSynced = !!match;
    return merged;
}
function th_refEscape(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function th_priceLabel(service) {
    if (service.priceLabel) return service.priceLabel;
    const price = Number(service.price) || 0;
    return price === 0 ? 'Consultation' : `GHC${price}`;
}

function th_buildReferenceServiceCard(ref, dept, placementKey, radioGroup, variant='simple') {
    const s = th_findServiceMatch(ref, placementKey, radioGroup);
    const type = s.inputType || 'radio';
    const id = s.id;
    const name = s.name || 'Service';
    const dur = Number(s.duration) || 0;
    const price = Number(s.price) || 0;
    const groupName = type === 'radio' ? (s.radioGroup || radioGroup || `bk_ref_${placementKey}`) : `bk_cb_${id}`;
    const safeId = bk_jsString(id);
    const safeName = bk_jsString(name);
    const safeDept = bk_jsString(dept);
    const safeGroup = bk_jsString(groupName);
    const label = th_refEscape(th_priceLabel(s));
    const desc = th_refEscape(s.desc || '');
    const title = th_refEscape(name);
    const inputId = `bk_cb_${id}`;
    const selected = (bk_selectedServices || []).some(item => item.id === id);
    const selectedClass = selected ? ' selected' : '';
    const checkedAttr = selected ? ' checked' : '';

    if (type === 'counter') {
        const qty = (bk_selectedServices || []).find(item => item.id === id)?.qty || 0;
        return `
            <div class="service th-ref-counter-service${qty > 0 ? ' selected' : ''}">
                <div class="service-row">
                    <div class="service-name">${title}</div>
                    <div class="price">${label}</div>
                </div>
                ${desc ? `<div class="service-desc">${desc}</div>` : ''}
                <div class="th-ref-counter-row">
                    <button type="button" class="counter-btn" onclick="bk_updateCounter('${safeId}',${price},${dur},'${safeName}',-1,'${safeDept}')">−</button>
                    <input type="number" id="bk_qty_${id}" value="${qty}" min="0" readonly>
                    <button type="button" class="counter-btn" onclick="bk_updateCounter('${safeId}',${price},${dur},'${safeName}',1,'${safeDept}')">+</button>
                </div>
            </div>`;
    }

    const inputType = type === 'radio' ? 'radio' : 'checkbox';
    return `
        <div class="${variant === 'service' ? 'service' : 'simple-service'} th-ref-selectable service-card${selectedClass}"
             onclick="bk_toggleCard(event,this,'${safeId}','${type}','${safeGroup}',${price},${dur},'${safeName}','${safeDept}')">
            <input type="${inputType}" name="${th_refEscape(groupName)}" id="${th_refEscape(inputId)}" ${checkedAttr}
                   style="position:absolute;opacity:0;pointer-events:none;width:1px;height:1px;">
            <div class="service-row">
                <div class="service-name">${title}</div>
                <div class="price">${label}</div>
            </div>
            ${desc ? `<div class="service-desc">${desc}</div>` : ''}
            ${variant === 'simple' ? `<button type="button" tabindex="-1" class="cta">${type === 'checkbox' ? 'Add Upgrade' : (title.toLowerCase().includes('repair') ? 'Select Repair' : 'Select Ritual')}</button>` : ''}
        </div>`;
}

function th_renderServiceRef(ref, dept, placementKey, radioGroup, variant='simple') {
    return th_buildReferenceServiceCard(ref, dept, placementKey, radioGroup, variant);
}

function th_isServiceNode(node) {
    return !node.children;
}

function th_systemIcon(node) {
    const t = String(node.title || '').trim();
    if (/^A1/i.test(t)) return 'A1';
    if (/^A2/i.test(t)) return 'A2';
    if (/^A3/i.test(t)) return 'A3';
    if (/^A4/i.test(t)) return 'A4';
    if (/^C1/i.test(t)) return 'C1';
    if (/^C2/i.test(t)) return 'C2';
    if (/gel systems/i.test(t)) return 'G';
    return '✦';
}

function th_renderSubmenu(node, dept, path, depth=1) {
    const key = `${path}_${th_slug(node.key || node.title || node.name)}`;
    const serviceChildren = (node.children || []).filter(th_isServiceNode);
    const groupChildren = (node.children || []).filter(child => !th_isServiceNode(child));

    const servicesHtml = serviceChildren.map(child => th_renderServiceRef(child, dept, `${key}_${th_slug(child.name || child.displayName)}`, key, 'simple')).join('');
    const groupsHtml = groupChildren.map(child => {
        const childKey = `${key}_${th_slug(child.key || child.title || child.name)}`;
        const grandChildren = child.children || [];
        const allGrandChildrenAreServices = grandChildren.length && grandChildren.every(th_isServiceNode);

        if (allGrandChildrenAreServices) {
            return th_renderSystem(child, dept, childKey);
        }

        const nested = grandChildren.map(grand => {
            if (th_isServiceNode(grand)) return th_renderServiceRef(grand, dept, `${childKey}_${th_slug(grand.name || grand.displayName)}`, childKey, 'service');
            return th_renderSubmenu(grand, dept, childKey, depth + 1);
        }).join('');

        return `
            <div class="system">
                <div class="system-head">
                    <div class="system-icon">${th_refEscape(th_systemIcon(child))}</div>
                    <div>
                        <h4>${th_refEscape(child.title || '')}</h4>
                        <p>${th_refEscape(child.description || '')}</p>
                    </div>
                </div>
                ${nested}
            </div>`;
    }).join('');

    return `
        <div class="submenu">
            <h3>${th_refEscape(node.title || '')}</h3>
            ${node.description ? `<p class="desc">${th_refEscape(node.description)}</p>` : ''}
            ${servicesHtml}
            ${groupsHtml}
        </div>`;
}

function th_renderSystem(node, dept, path) {
    const services = (node.children || []).map(child => th_renderServiceRef(child, dept, `${path}_${th_slug(child.name || child.displayName)}`, path, 'service')).join('');
    return `
        <div class="system">
            <div class="system-head">
                <div class="system-icon">${th_refEscape(th_systemIcon(node))}</div>
                <div>
                    <h4>${th_refEscape(node.title || '')}</h4>
                    <p>${th_refEscape(node.description || '')}</p>
                </div>
            </div>
            ${services}
        </div>`;
}

function th_renderTopNode(node, dept, index) {
    const key = `hand_${th_slug(node.key || node.title || index)}`;
    const openAttr = (node.key === 'hand-rituals' || node.key === 'pleiades-studio') ? ' open' : '';
    const serviceChildren = (node.children || []).filter(th_isServiceNode);
    const groupChildren = (node.children || []).filter(child => !th_isServiceNode(child));
    const servicesHtml = serviceChildren.map(child => th_renderServiceRef(child, dept, `${key}_${th_slug(child.name || child.displayName)}`, key, 'simple')).join('');
    const groupsHtml = groupChildren.map(child => th_renderSubmenu(child, dept, key)).join('');
    const badge = node.badge ? `<div class="badge">${th_refEscape(node.badge)}</div>` : '';
    const contentInner = node.badge ? `<div class="menu-card">${badge}${servicesHtml}${groupsHtml}</div>` : `${servicesHtml}${groupsHtml}`;

    return `
        <details class="th-ref-details"${openAttr}>
            <summary>
                <div class="title-block">
                    <strong>${th_refEscape(node.title || '')}</strong>
                    <span>${th_refEscape(node.description || '')}</span>
                </div>
                <div class="chev">+</div>
            </summary>
            <div class="content">${contentInner}</div>
        </details>`;
}

function th_openSelectedReferenceSections(container) {
    (bk_selectedServices || []).forEach(sel => {
        document.querySelectorAll(`[id="bk_cb_${sel.id}"]`).forEach(input => {
            input.checked = true;
            input.closest('.th-ref-selectable')?.classList.add('selected');
            input.closest('details')?.setAttribute('open', '');
        });
        document.querySelectorAll(`[id="bk_qty_${sel.id}"]`).forEach(qty => {
            qty.value = sel.qty || 1;
            qty.closest('.th-ref-counter-service')?.classList.toggle('selected', Number(sel.qty || 0) > 0);
            qty.closest('details')?.setAttribute('open', '');
        });
    });
}

function renderThurayaReferenceMenuForDept(dept) {
    const container = document.getElementById('bk_serviceMenu');
    if (!container) return;

    container.classList.add('th-ref-menu');
    container.innerHTML = THURAYA_HAND_MENU_REFERENCE.map((node, index) => th_renderTopNode(node, dept, index)).join('');
    th_openSelectedReferenceSections(container);

    setTimeout(bk_finalSyncCTAs, 60);
    updateBreakdown();
}


// ── THURAYA FOOT MENU CURATED ORDER ──────────────────────
// UI/data rendering only. Keeps the existing _buildCard / selection logic intact.
function th_cleanFootCategory(value) {
    return String(value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/^(?:[A-Z]|\d+)\.\s*/i, '')
        .replace(/^O\s+/i, '')
        .trim();
}

function th_footCategoryKey(s) {
    const raw = th_cleanFootCategory(s.subCategory || s.category || s.mainCategory || '');
    const upper = raw.toUpperCase();

    if (!upper || upper === 'SERVICES' || upper === 'SERVICE') return '';
    if (upper.includes('FOUNDATION')) return 'Foundation Rituals';
    if (upper.includes('URBAN')) return 'Urban Express Rituals';
    if (upper.includes('MEDI') || upper.includes('CLEANSE')) return 'Medi-Cleanse Series';
    if (upper.includes('FINISHING') || upper.includes('INDULGENCE')) return 'The Finishing Indulgences';
    if (upper.includes('POLISH') || upper.includes('FINISH')) return 'Polish & Finish';

    return raw;
}

function th_footMeta(cat, count, items) {
    const lower = String(cat || '').toLowerCase();
    const isOptional = lower.includes('finish') || lower.includes('polish') || lower.includes('cleanse') || (items || []).some(s => (s.inputType || 'radio') !== 'radio');
    const action = isOptional ? 'Choose your ritual · optional add-ons available' : 'Core treatments · choose one';
    return `${action} · ${count} option${count === 1 ? '' : 's'}`;
}

function renderFootMenuCustom(dept) {
    const container = document.getElementById('bk_serviceMenu');
    if (!container) return;

    container.classList.remove('th-ref-menu');

    const order = [
        'Foundation Rituals',
        'Urban Express Rituals',
        'Medi-Cleanse Series',
        'The Finishing Indulgences',
        'Polish & Finish'
    ];

    const grouped = {};
    (bk_menuServices || []).forEach(s => {
        const serviceDept = String(s.department || 'Hand').toLowerCase();
        const belongsToFoot = serviceDept === 'both' || serviceDept.includes('foot');
        if (!belongsToFoot) return;

        const cat = th_footCategoryKey(s);
        if (!cat) return; // removes the unwanted SERVICES bucket

        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(s);
    });

    const typeOrder = { radio: 0, checkbox: 1, counter: 2 };
    Object.values(grouped).forEach(items => {
        items.sort((a, b) =>
            (typeOrder[a.inputType || 'radio'] ?? 1) - (typeOrder[b.inputType || 'radio'] ?? 1) ||
            (Number(a.sortOrder) || 999) - (Number(b.sortOrder) || 999) ||
            (Number(a.order) || 999) - (Number(b.order) || 999) ||
            (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
        );
    });

    function renderFootSection(cat, items, sectionId) {
        return `
            <div class="thuraya-accordion-section" data-category="${cat}">
                <button type="button" class="thuraya-accordion-head" aria-expanded="false" aria-controls="${sectionId}" onclick="bk_toggleMenuSection(this)">
                    <span class="thuraya-accordion-title-wrap">
                        <span class="thuraya-accordion-title">${cat}</span>
                        <span class="thuraya-accordion-meta">${th_footMeta(cat, items.length, items)}</span>
                    </span>
                    <span class="thuraya-accordion-chevron">›</span>
                </button>
                <div class="thuraya-accordion-body" id="${sectionId}">
                    <div class="thuraya-accordion-inner">
                        ${items.map(s => _buildCard(s, dept)).join('')}
                    </div>
                </div>
            </div>`;
    }

    let html = '';
    const renderedCats = new Set();

    // Curated luxury order first.
    order.forEach((cat, index) => {
        const items = grouped[cat] || [];
        if (!items.length) return;
        renderedCats.add(cat);
        html += renderFootSection(cat, items, `bk_foot_section_${index}`);
    });

    // Option B fallback: any new Staff App categories appear after the curated menu.
    Object.keys(grouped)
        .filter(cat => cat && !renderedCats.has(cat) && !/^services?$/i.test(cat.trim()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
        .forEach((cat, index) => {
            const items = grouped[cat] || [];
            if (!items.length) return;
            html += renderFootSection(cat, items, `bk_foot_extra_section_${index}`);
        });

    container.innerHTML = html || '<p style="text-align:center;color:var(--text-muted);padding:32px 0;">No foot therapy services available.</p>';

    // Restore selected state after re-render and auto-open selected sections.
    bk_selectedServices.forEach(sel => {
        const cb  = document.getElementById('bk_cb_'  + sel.id);
        const qty = document.getElementById('bk_qty_' + sel.id);
        if (cb) {
            cb.checked = true;
            cb.closest('.service-card')?.classList.add('selected');
            const section = cb.closest('.thuraya-accordion-section');
            if (section) {
                section.classList.add('open');
                section.querySelector('.thuraya-accordion-head')?.setAttribute('aria-expanded', 'true');
            }
        }
        if (qty) {
            qty.value = sel.qty || 1;
            const section = qty.closest('.thuraya-accordion-section');
            if (section) {
                section.classList.add('open');
                section.querySelector('.thuraya-accordion-head')?.setAttribute('aria-expanded', 'true');
            }
        }
    });

    setTimeout(() => { bk_syncAllAccordionHeights(container); bk_finalSyncCTAs(); }, 60);
    updateBreakdown();
}


// ── THURAYA HAND MENU — FOOT-STYLE ACCORDION ─────────────
// Uses the approved Hand reference data as structure, but renders it with the
// same clean accordion UX as Foot Therapy. Firebase/Staff App values still win
// through th_findServiceMatch() before each card is built.
function th_collectHandLeafServices(node, out=[]) {
    if (!node) return out;
    if (!Array.isArray(node.children) || !node.children.length) {
        if (node.name || node.displayName) out.push(node);
        return out;
    }
    node.children.forEach(child => th_collectHandLeafServices(child, out));
    return out;
}

function th_handMeta(node, count) {
    const title = String(node?.title || '').toLowerCase();
    if (title.includes('add') || title.includes('upgrade')) return `Choose your ritual • optional add-ons available • ${count} option${count === 1 ? '' : 's'}`;
    if (title.includes('pleiades')) return `Enhancements • structure, design and finish • ${count} option${count === 1 ? '' : 's'}`;
    if (title.includes('repair')) return `Maintenance • corrective services • ${count} option${count === 1 ? '' : 's'}`;
    return `Core treatments • choose one • ${count} option${count === 1 ? '' : 's'}`;
}

function th_cleanHandCategory(value) {
    return String(value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/^(?:[A-Z]|\d+)\.\s*/i, '')
        .replace(/^O\s+/i, '')
        .trim();
}

function th_handCategoryKey(s) {
    const candidates = [s.mainCategory, s.category, s.subCategory, s.serviceType]
        .map(th_cleanHandCategory)
        .filter(Boolean);

    function mapHandCategory(raw) {
        const upper = String(raw || '').toUpperCase();
        if (!upper || upper === 'SERVICE' || upper === 'SERVICES') return '';
        if (upper.includes('HAND') && (upper.includes('THERAP') || upper.includes('RITUAL'))) return 'Hand Therapies';
        if (upper.includes('FINISHING') || upper.includes('INDULGENCE')) return 'Finishing Indulgences';
        if (upper.includes('NAIL ARCHITECTURE') || upper.includes('ACRYLIC') || upper.includes('BUILDER') || upper.includes('GEL EXTENSION')) return 'Nail Architecture';
        if (upper.includes('POLISH') || upper.includes('FINISH')) return 'Polish & Finish';
        if (upper.includes('PLEIADES')) return 'The Pleiades Studio';
        if (upper.includes('EDITORIAL')) return 'Editorial Nail Art';
        if (upper.includes('COUTURE')) return 'Couture Nail Art';
        if (upper.includes('EMBELLISH') || upper.includes('DRAWER') || upper.includes('STONE') || upper.includes('CRYSTAL')) return 'Embellishment Drawers';
        if (upper.includes('ADD') || upper.includes('UPGRADE')) return 'Luxe Add Ons & Upgrades';
        if (upper.includes('REPAIR')) return 'Repairs';
        return '';
    }

    for (const c of candidates) {
        const mapped = mapHandCategory(c);
        if (mapped) return mapped;
    }

    // Avoid creating one broad generic bucket when the Staff App sends a ritual group
    // such as "Hand Therapy & Enhancement Rituals" plus a more specific category.
    const generic = /^(hand\s+therapy|hand\s+therapies|hand\s+therapy\s*&\s*enhancement\s*rituals|services?)$/i;
    return candidates.find(c => !generic.test(c)) || candidates[0] || '';
}

function th_handMeta(cat, count, items) {
    const lower = String(cat || '').toLowerCase();
    const isOptional = lower.includes('finish') || lower.includes('polish') || lower.includes('art') || lower.includes('embellish') || lower.includes('add') || lower.includes('upgrade') || (items || []).some(s => (s.inputType || 'radio') !== 'radio');
    const action = isOptional ? 'Choose your ritual · optional add-ons available' : 'Core treatments · choose one';
    return `${action} · ${count} option${count === 1 ? '' : 's'}`;
}

function renderHandMenuFootStyle(dept) {
    const container = document.getElementById('bk_serviceMenu');
    if (!container) return;

    container.classList.remove('th-ref-menu');

    // HF89B.1: Client App Hand menu now renders directly from Menu_Settings_V2,
    // matching Foot Therapy behaviour. This removes the old curated-reference lock
    // that was hiding the approved Hand categories after sync.
    const order = [
        'Hand Therapies',
        'Finishing Indulgences',
        'Nail Architecture',
        'Polish & Finish',
        'The Pleiades Studio',
        'Editorial Nail Art',
        'Couture Nail Art',
        'Embellishment Drawers',
        'Luxe Add Ons & Upgrades',
        'Repairs'
    ];

    const grouped = {};
    (bk_menuServices || []).forEach(s => {
        const serviceDept = String(s.department || 'Hand').toLowerCase();
        const belongsToHand = serviceDept === 'both' || serviceDept.includes('hand') || (!serviceDept.includes('foot'));
        if (!belongsToHand) return;
        if (s.status && String(s.status).toLowerCase() !== 'active') return;

        const cat = th_handCategoryKey(s);
        if (!cat) return;

        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(s);
    });

    const typeOrder = { radio: 0, checkbox: 1, counter: 2 };
    Object.values(grouped).forEach(items => {
        items.sort((a, b) =>
            (typeOrder[a.inputType || 'radio'] ?? 1) - (typeOrder[b.inputType || 'radio'] ?? 1) ||
            (Number(a.sortOrder) || 999) - (Number(b.sortOrder) || 999) ||
            (Number(a.order) || 999) - (Number(b.order) || 999) ||
            (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
        );
    });

    function renderHandSection(cat, items, sectionId) {
        return `
            <div class="thuraya-accordion-section" data-category="${th_refEscape(cat)}">
                <button type="button" class="thuraya-accordion-head" aria-expanded="false" aria-controls="${sectionId}" onclick="bk_toggleMenuSection(this)">
                    <span class="thuraya-accordion-title-wrap">
                        <span class="thuraya-accordion-title">${th_refEscape(cat)}</span>
                        <span class="thuraya-accordion-meta">${th_refEscape(th_handMeta(cat, items.length, items))}</span>
                    </span>
                    <span class="thuraya-accordion-chevron">›</span>
                </button>
                <div class="thuraya-accordion-body" id="${sectionId}">
                    <div class="thuraya-accordion-inner">
                        ${items.map(s => _buildCard(s, dept)).join('')}
                    </div>
                </div>
            </div>`;
    }

    let html = '';
    const renderedCats = new Set();

    order.forEach((cat, index) => {
        const items = grouped[cat] || [];
        if (!items.length) return;
        renderedCats.add(cat);
        html += renderHandSection(cat, items, `bk_hand_section_${index}`);
    });

    Object.keys(grouped)
        .filter(cat => cat && !renderedCats.has(cat) && !/^services?$/i.test(cat.trim()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
        .forEach((cat, index) => {
            const items = grouped[cat] || [];
            if (!items.length) return;
            html += renderHandSection(cat, items, `bk_hand_extra_section_${index}`);
        });

    container.innerHTML = html || '<p style="text-align:center;color:var(--text-muted);padding:32px 0;">No hand therapy services available.</p>';

    // Restore selected state after re-render and auto-open selected sections.
    bk_selectedServices.forEach(sel => {
        const cb  = document.getElementById('bk_cb_'  + sel.id);
        const qty = document.getElementById('bk_qty_' + sel.id);
        if (cb) {
            cb.checked = true;
            cb.closest('.service-card')?.classList.add('selected');
            const section = cb.closest('.thuraya-accordion-section');
            if (section) {
                section.classList.add('open');
                section.querySelector('.thuraya-accordion-head')?.setAttribute('aria-expanded', 'true');
            }
        }
        if (qty) {
            qty.value = sel.qty || 1;
            const section = qty.closest('.thuraya-accordion-section');
            if (section) {
                section.classList.add('open');
                section.querySelector('.thuraya-accordion-head')?.setAttribute('aria-expanded', 'true');
            }
        }
    });

    setTimeout(() => { bk_syncAllAccordionHeights(container); bk_finalSyncCTAs(); }, 60);
    updateBreakdown();
}


// ── HF89B2: TRUE Menu_Settings_V2 hierarchy renderer ─────────────
// Client App only. Uses Menu_Settings_V2 as the single display structure:
// Department → Main Category → Sub Category → Service Name.
function th_v2Text(value, fallback='') {
    return String(value ?? fallback).trim().replace(/\s+/g, ' ');
}

function th_v2ServiceDeptMatches(s, dept) {
    const d = String(s.department || s.appliesTo || '').toLowerCase();
    if (d.includes('both') || d.includes('hand & foot') || d.includes('hand/foot')) return true;
    if (dept === 'Foot') return d.includes('foot') || d.includes('feet');
    if (dept === 'Hand') return d.includes('hand') || (!d.includes('foot') && !d.includes('feet'));
    return true;
}

// HF89B6: Menu_Settings_V2 priority enforcement.
// Sort Order is the single ordering authority; text sorting is only a fallback
// when Menu Settings V2 has no usable Sort Order for that level.
function th_v2SortValue(value, fallback = 999999) {
    const n = Number(String(value ?? '').replace(/[^0-9.\-]/g, ''));
    return Number.isFinite(n) ? n : fallback;
}

function th_v2GroupOrder(group) {
    return th_v2SortValue(group?.order);
}

function th_v2DeptOrder(dept) {
    const d = String(dept || '').toLowerCase();
    if (d.includes('hand')) return 10;
    if (d.includes('foot') || d.includes('feet')) return 20;
    if (d.includes('both')) return 30;
    return 99;
}

function th_v2TieBreak(a, b) {
    return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
}



// HF89B7: Live Final Menu priority map from Menu Settings V2 display.
// The Client App must match the Live Final Menu accordion order, not the
// per-service Sort Order when service rows use their own internal ordering.
const TH_LIVE_FINAL_MENU_PRIORITY = {
    Hand: [
        'Hand Therapies',
        'Finishing Indulgences',
        'Nail Architecture',
        'Polish & Finish',
        'The Pleiades Studio',
        'Editorial Nail Art',
        'Couture Nail Art',
        'Embellishment Drawers'
    ],
    Foot: [
        'Foundation Rituals',
        'Urban Express Rituals',
        'The Medi-Cleanse Series',
        'Finishing Indulgences',
        'Polish & Finish',
        'Editorial Nail Art'
    ]
};

function th_liveKey(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function th_livePriority(dept, title, fallback = 999999) {
    const list = TH_LIVE_FINAL_MENU_PRIORITY[dept] || [];
    const target = th_liveKey(title);
    const idx = list.findIndex(x => th_liveKey(x) === target);
    return idx >= 0 ? (idx + 1) * 1000 : fallback;
}

function th_liveSortGroups(dept, a, b) {
    if (a.configured || b.configured) return th_v2GroupOrder(a) - th_v2GroupOrder(b) || th_v2TieBreak(a.title,b.title);
    const ap = th_livePriority(dept, a.title, th_v2GroupOrder(a));
    const bp = th_livePriority(dept, b.title, th_v2GroupOrder(b));
    return ap - bp || th_v2GroupOrder(a) - th_v2GroupOrder(b) || th_v2TieBreak(a.title, b.title);
}

// Role annotations over observed published IDs only. No prices or durations are stored here.
const bk_curateFoundationIds = new Set(["foot__foundation_rituals__foundation_rituals__main_therapy__silk_skin_ritual", "foot__foundation_rituals__foundation_rituals__main_therapy__the_refinement_indulgence", "foot__urban_express_rituals__urban_express_rituals__main_therapy__rapid_reboot", "hand__hand_therapies__hand_therapies__main_therapy__precision_groom_men", "hand__hand_therapies__hand_therapies__main_therapy__silken_restore_hand_balance", "hand__hand_therapies__hand_therapies__main_therapy__youthful_touch_hand_renewal"]);
let bk_menuExperience = 'browse';
function bk_isCuratedFoundation(service) {
    if (!Number.isFinite(service.duration) || service.duration <= 0 || service.inputType !== 'radio') return false;
    if (bk_curateFoundationIds.has(service.id)) return reviewedTherapyRole(service);
    const group=String(service.ritualGroup||service.mainCategory||'').trim().toLowerCase();
    const category=String(service.category||service.subCategory||'').trim().toLowerCase();
    const role=String(service.serviceType||'').trim().toLowerCase();
    if (service.sourceCollection==='Menu_Settings_V2' &&
        Number.isInteger(service.publicationVersion) && service.publicationVersion>0 &&
        service.isActive===true && !['inactive','archived','disabled','deleted'].includes(String(service.status||'').trim().toLowerCase()) &&
        ['Hand','Foot'].includes(service.department) && group && category &&
        !['finishing indulgences','artistry'].some(excluded=>group===excluded||category===excluded) &&
        ['foundation','main therapy'].includes(role)) return true;
    const name=String(service.serviceName||service.name||'').trim().toLowerCase();
    return group==='nail architecture' && ['biab','duragel','gel-x','sculpt acrylic','acrylic'].includes(category) &&
        /(?:\bfull set\b|\bextensions\b|\boverlay\b)/.test(name) && !/removal|infill|repair/.test(name);

}
// Structural presentation evidence: Hand DOCX body 26/53; Foot DOCX body 11/17.
function reviewedTherapyRole(service) {
    const roles = {"foot__foundation_rituals__foundation_rituals__main_therapy__silk_skin_ritual": ["Silk Skin Ritual", "Foot", "Foundation Rituals", "Foundation Rituals", ""], "foot__foundation_rituals__foundation_rituals__main_therapy__the_refinement_indulgence": ["The Refinement Indulgence", "Foot", "Foundation Rituals", "Foundation Rituals", ""], "foot__urban_express_rituals__urban_express_rituals__main_therapy__rapid_reboot": ["Rapid Reboot", "Foot", "Foundation Rituals", "Foundation Rituals", ""], "hand__hand_therapies__hand_therapies__main_therapy__precision_groom_men": ["Precision Groom — Men", "Hand", "Hand Therapies", "Core Hand Rituals", ""], "hand__hand_therapies__hand_therapies__main_therapy__silken_restore_hand_balance": ["Silken Restore — Hand Balance", "Hand", "Hand Therapies", "Core Hand Rituals", ""], "hand__hand_therapies__hand_therapies__main_therapy__youthful_touch_hand_renewal": ["Youthful Touch — Hand Renewal", "Hand", "Hand Therapies", "Core Hand Rituals", ""]};
    if (!Object.hasOwn(roles, service.id)) return false;
    const published = [service.serviceName || service.name, service.department,
        service.ritualGroup || service.mainCategory, service.category || service.subCategory, service.serviceType || ''];
    return roles[service.id].every((value,index) => value === published[index]);
}
function referenceElevation(base, extra) {
    const foundations = {"foot__foundation_rituals__foundation_rituals__main_therapy__silk_skin_ritual": "Foot", "foot__foundation_rituals__foundation_rituals__main_therapy__the_refinement_indulgence": "Foot", "foot__urban_express_rituals__urban_express_rituals__main_therapy__rapid_reboot": "Foot", "hand__hand_therapies__hand_therapies__main_therapy__precision_groom_men": "Hand", "hand__hand_therapies__hand_therapies__main_therapy__silken_restore_hand_balance": "Hand", "hand__hand_therapies__hand_therapies__main_therapy__youthful_touch_hand_renewal": "Hand"};
    const indulgences = {"foot__finishing_indulgences__finishing_indulgences__add_on__hot_stone_foot_therapy": "Foot", "foot__finishing_indulgences__finishing_indulgences__add_on__paraffin_restoration_mask": "Foot", "hand__finishing_indulgences__finishing_indulgences__add_on__hot_stone_arm_massage": "Hand", "hand__finishing_indulgences__finishing_indulgences__add_on__lush_arm_sculpt_massage": "Hand"};
    const roles={"foot__finishing_indulgences__finishing_indulgences__add_on__hot_stone_foot_therapy": ["Hot Stone Foot Therapy", "Foot", "Finishing Indulgences", "Finishing Indulgences", ""], "foot__finishing_indulgences__finishing_indulgences__add_on__paraffin_restoration_mask": ["Paraffin Restoration Mask", "Foot", "Finishing Indulgences", "Finishing Indulgences", ""], "hand__finishing_indulgences__finishing_indulgences__add_on__hot_stone_arm_massage": ["Hot Stone Arm Massage", "Hand", "Finishing Indulgences", "Finishing Indulgences", ""], "hand__finishing_indulgences__finishing_indulgences__add_on__lush_arm_sculpt_massage": ["Lush Arm Sculpt Massage", "Hand", "Finishing Indulgences", "Finishing Indulgences", ""]};
    const current=[extra.serviceName||extra.name,extra.department,extra.ritualGroup||extra.mainCategory,extra.category||extra.subCategory,extra.serviceType||''];
    if(!Object.hasOwn(roles,extra.id)||!roles[extra.id].every((v,i)=>v===current[i]))return false;
    const side=foundations[base.id];
    return reviewedTherapyRole(base) && (side==='Hand'||side==='Foot') && side===indulgences[extra.id] &&
        base.department===side && extra.department===side &&
        Number(base.duration)>0 && Number(extra.duration)>0 &&
        String(extra.ritualGroup||extra.mainCategory||'').trim().toLowerCase()==='finishing indulgences' &&
        !Object.hasOwn(extra,'compatibleWith') && !Object.hasOwn(extra,'compatibleRitualGroups');
}
function bk_curateStage(service, selected, catalogue) {
    if(!Number.isFinite(Number(service.price))||Number(service.price)<0||!Number.isFinite(Number(service.duration))||Number(service.duration)<0||
        service.isActive===false||['inactive','archived','disabled','deleted'].includes(String(service.status||'').toLowerCase()))return null;
    const base = catalogue.find(row => row.id === selected[0]?.id && bk_isCuratedFoundation(row));
    const sameDepartment = base && (base.department === service.department || base.department === 'Both' || service.department === 'Both');
    const alias = base?.ritualGroup || base?.mainCategory;
    const compatible = sameDepartment && (
        (Array.isArray(service.compatibleWith) && service.compatibleWith.includes(base.id)) ||
        (Array.isArray(service.compatibleRitualGroups) && typeof alias === 'string' && alias && service.compatibleRitualGroups.includes(alias))
    );
    if (bk_isCuratedFoundation(service)) {
        const type = String(service.serviceType || '').trim().toLowerCase();
        if (base && base.id !== service.id && compatible && type === 'structure' &&
            treatmentHouse(base, base.department).startsWith('House I · ') &&
            treatmentHouse(service, service.department) === 'House II · The Pleiades Studio') return 'pleiades';
        return 'foundation';
    }
    if (!sameDepartment) return null;
    const group = String(service.ritualGroup || service.mainCategory || '').trim().toLowerCase();
    const category = String(service.category || service.subCategory || '').trim().toLowerCase();
    const stage = group === 'finishing indulgences' || category === 'finishing indulgences' ? 'elevation' :
        treatmentHouse(service)==='House III · Design Canvas' &&
        ['finish','quantity'].includes(String(service.serviceType||'').trim().toLowerCase()) ? 'canvas' : null;
    if (!stage) return null;
    return compatible || (stage==='elevation'&&referenceElevation(base,service)) ? stage : null;
}
function bk_assertCuratedSelection(selected, catalogue) {
    if (!selected.length) return;
    let foundations = 0, canvas = 0;
    for (const item of selected) {
        const service=catalogue.find(row=>row.id===item.id);
        const stage=service && bk_curateStage(service, selected, catalogue);
        if (!stage || !Number.isInteger(item.qty)||item.qty<1||item.qty>99||(service.inputType!=='counter'&&item.qty!==1) || Number(item.price)!==Number(service.price) || Number(item.dur)!==Number(service.duration) ||
            (item.curateVersion ?? null)!==(service.publicationVersion ?? null))
            throw Error('The published treatment or compatibility changed. Review your selection again.');
        if (stage==='foundation') foundations++;
        if (stage==='canvas') canvas++;
    }
    if (foundations!==1 || canvas>1) throw Error('Choose one published foundation and at most one Design Canvas finish.');
}
function bk_curatedQuantity(id, price, dur, name, delta, selected, catalogue) {
    const service=catalogue.find(item=>item.id===id);
    const stage=service&&bk_curateStage(service,selected,catalogue);
    if(!stage||stage==='foundation'||service.inputType!=='counter'||!Number.isInteger(delta)||
        Number(price)!==Number(service.price)||Number(dur)!==Number(service.duration))return null;
    const qty=(selected.find(item=>item.id===id)?.qty||0)+delta;
    if(!Number.isInteger(qty)||qty<0||qty>99)return null;
    const next=selected.filter(item=>item.id!==id&&!(qty>0&&stage==='canvas'&&
        bk_curateStage(catalogue.find(row=>row.id===item.id)||{},selected,catalogue)==='canvas'));
    if(qty>0)next.push({id,type:'counter',price,dur,name,qty,curateVersion:service.publicationVersion??null});
    bk_assertCuratedSelection(next,catalogue);
    return next;
}
window.thCuratedQuantity=bk_curatedQuantity;
const bk_curateStages = [['foundation','Foundation'],['elevation','Elevation / Finishing Indulgence'],['canvas','Design Canvas']];
function bk_renderCurateStages(render) {
    return bk_curateStages.map(([stage,label])=>{
        const html=render(stage)+(stage==='elevation'?render('pleiades'):'');
        return `<section aria-label="${label}"><h3>${label}</h3>${html || '<p>No configured treatments available for this stage.</p>'}</section>`;
    }).join('')+'<p>Continue to Booking Review to check availability and the final price.</p>';
}
Object.assign(window,{thCurateStage:bk_curateStage,thAssertCuratedSelection:bk_assertCuratedSelection,thRenderCurateStages:bk_renderCurateStages});
window.thIsCuratedPublishedFoundation = bk_isCuratedFoundation;
window.bk_setMenuExperience = function(mode) {
    if (!['browse','curate'].includes(mode) || mode === bk_menuExperience) return;
    if (bk_selectedServices.length) {
        window.alert('Clear the current treatment selection before changing menu view.');
        return;
    }
    bk_menuExperience = mode;
    renderMenuForDept(bk_selectedDept);
};
// Display labels from the Hand/Foot menu references. Published data is left intact.
function treatmentHouse(service, department) {
    const path = window.ThurayaMenuHierarchy.placement(service,department);
    if (path) return window.ThurayaMenuHierarchy.houseLabel(department,path.house);
    const group=String(service.ritualGroup||service.mainCategory||'').trim().toLowerCase();
    const category=String(service.category||service.subCategory||'').trim().toLowerCase();
    const canvas=['design canvas','polish & finish','editorial nail art','couture nail art','embellishment drawers'];
    if(canvas.includes(group)||canvas.includes(category))return 'House III · Design Canvas';
    if(['the pleiades studio','nail architecture','nail care','nail care & refinements'].includes(group))return 'House II · The Pleiades Studio';
    if(['hand therapies','hand therapy rituals','foot therapies','foot therapy rituals','foundation rituals','finishing indulgences','the medi-cleanse series'].includes(group)||category==='finishing indulgences'){
        const side=['Hand','Foot'].includes(service.department)?service.department:department;
        if(['Hand','Foot'].includes(side))return 'House I · '+side+' Therapy Rituals';
    }
    return 'Published treatments · House unassigned';
}
function thRenderTreatmentHouses(groups,department,renderGroup){
    const hierarchy = window.ThurayaMenuHierarchy;
    const houses=new Map([1,2,3].map(i=>[hierarchy.houseLabel(department,i),[]]));let index=0;
    for(const group of groups){
        const split=new Map();
        for(const [key,sub] of group.subGroups){
            for(const item of sub.items){
                const house=treatmentHouse(item,department);
                if(!split.has(house))split.set(house,{...group,count:0,subGroups:new Map()});
                const copy=split.get(house);
                if(!copy.subGroups.has(key))copy.subGroups.set(key,{...sub,items:[]});
                copy.subGroups.get(key).items.push(item);copy.count++;
            }
        }
        for(const [house,copy] of split){
            if(!houses.has(house))houses.set(house,[]);
            houses.get(house).push(copy);
        }
    }
    return [...houses].map(([house,entries])=>`<section aria-label="${house}"><h4>${house}</h4>${entries.length ?
        entries.map(entry=>renderGroup(entry,index++)).join('') : '<p>No treatments are placed here.</p>'}</section>`).join('');
}
window.thRenderTreatmentHouses=thRenderTreatmentHouses;
function th_v2BuildHierarchy(dept, stage = null, selected = bk_selectedServices, catalogue = bk_menuServices) {
    const groups = new Map();

    (catalogue || []).forEach(s => {
        if (!bk_menuIsActive(s)) return;
        if (stage && bk_curateStage(s,selected,catalogue)!==stage) return;
        if (!th_v2ServiceDeptMatches(s, dept)) return;

        const path = window.ThurayaMenuHierarchy.placement(s, dept);
        const main = path?.department || th_v2Text(s.mainCategory || s.ritualGroup || s.category || 'Services', 'Services');
        const mainDesc = th_v2Text(s.mainCategoryDescription || s.ritualGroupDescription || '');
        const subRaw = th_v2Text(s.subCategory || s.category || s.serviceType || '');
        const sub = path?.collection || ((!subRaw || subRaw.toLowerCase() === main.toLowerCase()) ? 'Services' : subRaw);
        const subDesc = th_v2Text(s.categoryDescription || s.subCategoryDescription || s.serviceTypeDescription || '');
        const order = path?.departmentOrder ?? th_v2SortValue(s.sortOrder ?? s.order);

        const groupKey = path ? 'configured:' + path.house + ':' + main : 'legacy:' + main;
        if (!groups.has(groupKey)) {
            groups.set(groupKey, { title: main, desc: mainDesc, order, configured:!!path, count: 0, subGroups: new Map() });
        }
        const g = groups.get(groupKey);
        if (!g.desc && mainDesc) g.desc = mainDesc;
        g.order = Math.min(g.order, order);
        g.count += 1;

        const collectionOrder = path?.collectionOrder ?? order;
        if (!g.subGroups.has(sub)) {
            g.subGroups.set(sub, { title: sub, desc: subDesc, order:collectionOrder, items: [] });
        }
        const sg = g.subGroups.get(sub);
        if (!sg.desc && subDesc) sg.desc = subDesc;
        sg.order = Math.min(sg.order, collectionOrder);
        sg.items.push(s);
    });

    const typeOrder = { radio: 0, checkbox: 1, counter: 2 };
    groups.forEach(g => {
        g.subGroups.forEach(sg => {
            sg.items.sort((a, b) =>
                th_v2SortValue(a.sortOrder ?? a.order) - th_v2SortValue(b.sortOrder ?? b.order) ||
                (typeOrder[a.inputType || 'radio'] ?? 1) - (typeOrder[b.inputType || 'radio'] ?? 1) ||
                th_v2TieBreak(a.name || a.serviceName, b.name || b.serviceName)
            );
        });
    });

    return Array.from(groups.values()).sort((a, b) => th_liveSortGroups(dept, a, b));
}

function th_v2PublishSortAudit(services) {
    const audit = (services || []).map(s => ({
        department: s.department || s.appliesTo || '',
        mainCategory: s.mainCategory || s.ritualGroup || s.category || '',
        subCategory: s.subCategory || s.category || s.serviceType || '',
        serviceName: s.name || s.serviceName || '',
        sortOrder: th_v2SortValue(s.sortOrder ?? s.order),
        status: s.status || ''
    })).sort((a, b) =>
        th_v2DeptOrder(a.department) - th_v2DeptOrder(b.department) ||
        th_v2SortValue(a.sortOrder) - th_v2SortValue(b.sortOrder) ||
        th_v2TieBreak(a.mainCategory, b.mainCategory) ||
        th_v2TieBreak(a.subCategory, b.subCategory) ||
        th_v2TieBreak(a.serviceName, b.serviceName)
    );
    window.THURAYA_CLIENT_MENU_SORT_AUDIT = audit;
    if (window.console && console.table) console.table(audit);
}

function th_v2Meta(group) {
    const subCount = Array.from(group.subGroups.values()).filter(sg => sg.title !== 'Services').length;
    const count = group.count || 0;
    if (group.desc) return `${group.desc} • ${count} option${count === 1 ? '' : 's'}`;
    if (subCount) return `${subCount} section${subCount === 1 ? '' : 's'} • ${count} option${count === 1 ? '' : 's'}`;
    return `${count} option${count === 1 ? '' : 's'}`;
}

function th_renderV2MenuForDept(dept) {
    const container = document.getElementById('bk_serviceMenu');
    if (!container) return;

    container.classList.remove('th-ref-menu');
    container.classList.add('th-v2-menu');

    const groups = th_v2BuildHierarchy(dept);

    function renderSubGroup(sg) {
        const showHeading = sg.title && sg.title !== 'Services';
        return `
            ${showHeading ? `<div class="menu-subgroup-label th-v2-subgroup">${th_refEscape(sg.title)}${sg.desc ? `<span>${th_refEscape(sg.desc)}</span>` : ''}</div>` : ''}
            <div class="thuraya-accordion-inner">${sg.items.map(s => _buildCard(s, dept)).join('')}</div>`;
    }

    function renderGroup(group, index) {
        const sectionId = `bk_v2_${dept.toLowerCase()}_${index}`;
        const subGroups = Array.from(group.subGroups.values()).sort((a, b) =>
            th_v2GroupOrder(a) - th_v2GroupOrder(b) ||
            th_v2TieBreak(a.title, b.title)
        );
        return `
            <div class="thuraya-accordion-section th-v2-section" data-category="${th_refEscape(group.title)}">
                <button type="button" class="thuraya-accordion-head" aria-expanded="false" aria-controls="${sectionId}" onclick="bk_toggleMenuSection(this)">
                    <span class="thuraya-accordion-title-wrap">
                        <span class="thuraya-accordion-title">${th_refEscape(group.title)}</span>
                        <span class="thuraya-accordion-meta">${th_refEscape(th_v2Meta(group))}</span>
                    </span>
                    <span class="thuraya-accordion-chevron">›</span>
                </button>
                <div class="thuraya-accordion-body" id="${sectionId}">
                    ${subGroups.map(renderSubGroup).join('')}
                </div>
            </div>`;
    }

    const navigation = `<div aria-label="Treatment selection">
        <button type="button" aria-pressed="${bk_menuExperience==='curate'}" onclick="bk_setMenuExperience('curate')">Curate My Ritual</button>
        <button type="button" aria-pressed="${bk_menuExperience==='browse'}" onclick="bk_setMenuExperience('browse')">Browse All</button>
    </div>`;
    const guidance = bk_menuExperience==='curate' ? '<p>Choose a published foundation. Only explicitly compatible finishing options appear.</p>' : '';
    let index=0;
    const renderHouses=items=>thRenderTreatmentHouses(items,dept,group=>renderGroup(group,index++));
    const body=bk_menuExperience==='curate'
        ? bk_renderCurateStages(stage=>renderHouses(th_v2BuildHierarchy(dept,stage)))
        : renderHouses(groups);
    container.innerHTML = navigation + guidance + (body || '<p>No treatments available in this view.</p>');

    bk_selectedServices.forEach(sel => {
        const cb  = document.getElementById('bk_cb_'  + sel.id);
        const qty = document.getElementById('bk_qty_' + sel.id);
        const input = cb || qty;
        if (cb) { cb.checked = true; cb.closest('.service-card')?.classList.add('selected'); }
        if (qty) qty.value = sel.qty || 1;
        const section = input?.closest('.thuraya-accordion-section');
        if (section) {
            section.classList.add('open');
            section.querySelector('.thuraya-accordion-head')?.setAttribute('aria-expanded', 'true');
        }
    });

    setTimeout(() => { bk_syncAllAccordionHeights(container); bk_finalSyncCTAs(); }, 80);
    updateBreakdown();
}
// ── END HF89B2 V2 renderer ─────────────────────────────────────────

function renderMenuForDept(dept) {
    // HF89B8 Client App clean menu sync:
    // Menu_Settings_V2 is the only live menu source. No legacy/static menu fallback.
    if (dept === 'Hand' || dept === 'Foot') return th_renderV2MenuForDept(dept);

    const container = document.getElementById('bk_serviceMenu');
    if (container) container.innerHTML =
        '<p style="text-align:center;color:var(--text-muted);padding:32px 0;">Please choose Hand Therapy or Foot Therapy.</p>';
}


// HF89B Client App Menu_Settings_V2 sync helper.
// Read-only diagnostic used after staging upload: run THURAYA_CLIENT_MENU_SYNC in console.
window.THURAYA_CLIENT_VALIDATE_MENU_SYNC = function(){
    const state = window.THURAYA_CLIENT_MENU_SYNC || {};
    return {
        source: state.source || 'not-loaded',
        total: state.total || 0,
        hand: state.hand || 0,
        foot: state.foot || 0,
        both: state.both || 0,
        ok: !!(state.total && (state.hand || state.both) && (state.foot || state.both)),
        updatedAt: state.updatedAt || null
    };
};

// HF89B8 audit helper: confirms the Client App has no active legacy menu source.
window.THURAYA_CLIENT_MENU_SOURCE_AUDIT = function(){
    const services = window.bk_menuServices || [];
    const sources = Array.from(new Set(services.map(s => s.sourceCollection || 'unknown')));
    return {
        expectedSource: 'Menu_Settings_V2',
        activeSources: sources,
        total: services.length,
        clean: sources.length === 0 || sources.every(s => s === 'Menu_Settings_V2')
    };
};

// ── THURAYA SERVICE MENU INTERACTION POLISH — SAFE UI ONLY ─────────────
// Multiple sections can stay open. All sections start collapsed.
// This updates only visual/tap behavior; booking, Firebase and selection logic are untouched.
function bk_syncAccordionHeight(section) {
    if (!section) return;
    const body = section.querySelector(':scope > .thuraya-accordion-body');
    if (!body) return;

    // HF89B5 Client App only:
    // Menu_Settings_V2 categories can contain many services. The older CSS had a
    // fixed 2400px accordion ceiling, which could visually cut off long categories
    // such as Nail Architecture even when the data was loaded correctly.
    if (section.classList.contains('open')) {
        const fullHeight = Math.max(body.scrollHeight, body.firstElementChild?.scrollHeight || 0, 1);
        body.style.setProperty('max-height', fullHeight + 80 + 'px', 'important');
        body.style.setProperty('overflow', 'hidden', 'important');
    } else {
        body.style.setProperty('max-height', '0px', 'important');
        body.style.setProperty('overflow', 'hidden', 'important');
    }
}

function bk_syncAccordionAncestors(section) {
    let parent = section?.parentElement?.closest('.thuraya-accordion-section');
    while (parent) {
        bk_syncAccordionHeight(parent);
        parent = parent.parentElement?.closest('.thuraya-accordion-section');
    }
}

function bk_syncAllAccordionHeights(scope) {
    const root = scope || document;
    root.querySelectorAll('.thuraya-accordion-section').forEach(section => bk_syncAccordionHeight(section));
}

window.bk_toggleMenuSection = function(btn) {
    const section = btn?.closest('.thuraya-accordion-section');
    if (!section) return;

    const isOpen = section.classList.toggle('open');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    section.classList.add('th-menu-touched');

    bk_syncAccordionHeight(section);
    bk_syncAccordionAncestors(section);

    setTimeout(() => {
        bk_syncAccordionHeight(section);
        bk_syncAccordionAncestors(section);
        if (typeof bk_finalSyncCTAs === 'function') bk_finalSyncCTAs();
    }, 260);
};

window.addEventListener('resize', () => bk_syncAllAccordionHeights(document));
// ── END THURAYA SERVICE MENU INTERACTION POLISH ────────────────────

function bk_jsString(value) {
    return String(value ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ');
}

function _buildCard(s, dept) {
    const type     = s.inputType || 'radio';
    const name     = s.name      || 'Service';
    const dur      = Number(s.duration) || 0;
    const price    = Number(s.price)    || 0;
    const descHtml = s.desc ? `<div class="service-card-desc">${s.desc}</div>` : '';
    const tagHtml  = (s.tag && s.tag !== 'None') ? `<span class="hl-tag">${s.tag}</span>` : '';
    const priceDisplay = s.priceLabel || `${price} GHC`;
    const priceTag = `<span class="service-price-pill">${dur > 0 ? dur + ' mins &nbsp;|&nbsp; ' : ''}${priceDisplay}</span>`;
    const safeName = bk_jsString(name);
    const safeDept = bk_jsString(dept);
    const safeId = bk_jsString(s.id);

    if (type === 'counter') {
        return `
            <div class="service-card" style="align-items:center;">
                <div class="service-card-body" style="pointer-events:none;">
                    <div class="service-card-name">${name} ${tagHtml}</div>
                    ${descHtml}${priceTag}
                </div>
                <div class="counter-box">
                    <button class="counter-btn" onclick="bk_updateCounter('${safeId}',${price},${dur},'${safeName}',-1,'${safeDept}')">−</button>
                    <input type="number" id="bk_qty_${s.id}" value="0" min="0" readonly
                        style="width:44px;height:36px;text-align:center;padding:4px;font-weight:700;border:1px solid var(--border);border-radius:6px;">
                    <button class="counter-btn" onclick="bk_updateCounter('${safeId}',${price},${dur},'${safeName}',1,'${safeDept}')">+</button>
                </div>
            </div>`;
    }

    const groupName = type === 'radio' ? (s.radioGroup || `bk_base_${dept}`) : `bk_cb_${s.id}`;
    const inputEl   = type === 'radio'
        ? `<input type="radio"    name="${groupName}" id="bk_cb_${s.id}"
               style="width:18px;height:18px;min-width:18px;flex-shrink:0;pointer-events:none;accent-color:var(--gold);margin-top:2px;">`
        : `<input type="checkbox"                    id="bk_cb_${s.id}"
               style="width:18px;height:18px;min-width:18px;flex-shrink:0;pointer-events:none;accent-color:var(--gold);margin-top:2px;">`;

    return `
        <div class="service-card" onclick="bk_toggleCard(event,this,'${safeId}','${type}','${groupName}',${price},${dur},'${safeName}','${safeDept}')">
            ${inputEl}
            <div class="service-card-body">
                <div class="service-card-name">${name} ${tagHtml}</div>
                ${descHtml}${priceTag}
            </div>
        </div>`;
}

window.bk_toggleCard = function(event, card, id, type, groupName, price, dur, name, dept) {
    event.preventDefault();
    const input = document.getElementById('bk_cb_' + id);
    if (!input) return;
    if (bk_menuExperience === 'curate') {
        const service=bk_menuServices.find(item=>item.id===id);
        const stage=service&&bk_curateStage(service,bk_selectedServices,bk_menuServices);
        if(!stage||Number(price)!==Number(service.price)||Number(dur)!==Number(service.duration))return;
        const wasSelected=bk_selectedServices.some(item=>item.id===id);
        let next=stage==='foundation'?[]:bk_selectedServices.filter(item=>item.id!==id &&
            !(stage==='canvas'&&bk_curateStage(bk_menuServices.find(row=>row.id===item.id)||{},bk_selectedServices,bk_menuServices)==='canvas'));
        if(!wasSelected)next.push({id,type,price,dur,name,qty:1,dept:dept||bk_selectedDept,curateVersion:service.publicationVersion??null});
        bk_assertCuratedSelection(next,bk_menuServices);
        bk_selectedServices=next;
        renderMenuForDept(bk_selectedDept);
        return;
    }
    if (type === 'radio') {
        document.querySelectorAll(`input[name="${groupName}"]`).forEach(r => {
            r.checked = false;
            r.closest('.service-card')?.classList.remove('selected');
        });
        bk_selectedServices = bk_selectedServices.filter(s => {
            const el = document.getElementById('bk_cb_' + s.id);
            if (!el) return true;
            return el.getAttribute('name') !== groupName && !(el.type === 'radio' && el.name === groupName);
        });
        const wasSelected = input.checked;
        if (!wasSelected) {
            input.checked = true;
            card.classList.add('selected');
            bk_selectedServices.push({ id, type, price, dur, name, qty: 1, dept: dept || bk_selectedDept });
        }
    } else {
        input.checked = !input.checked;
        card.classList.toggle('selected', input.checked);
        if (input.checked) {
            bk_selectedServices.push({ id, type, price, dur, name, qty: 1, dept: dept || bk_selectedDept });
        } else {
            bk_selectedServices = bk_selectedServices.filter(s => s.id !== id);
        }
    }
    updateBreakdown();
};

window.bk_updateCounter = function(id, price, dur, name, delta, dept) {
    if (bk_menuExperience==='curate') {
        const next=bk_curatedQuantity(id,price,dur,name,delta,bk_selectedServices,bk_menuServices);
        if(next){bk_selectedServices=next;renderMenuForDept(bk_selectedDept);}
        return;
    }
    const input = document.getElementById('bk_qty_' + id);
    if (!input) return;
    let val = Math.max(0, (parseInt(input.value) || 0) + delta);
    input.value = val;
    input.closest('.th-ref-counter-service')?.classList.toggle('selected', val > 0);
    bk_selectedServices = bk_selectedServices.filter(s => s.id !== id);
    if (val > 0) bk_selectedServices.push({ id, type: 'counter', price, dur, name, qty: val, dept: dept || bk_selectedDept });
    updateBreakdown();
};


// ── THURAYA FINAL CTA PATCH — CLEAN / DOM SAFE ────────────
// Uses existing service button only. Creates/moves only the time CTA if needed.
// No dependency on bk_selectedServices inside CTA sync, so it cannot crash.
function bk_finalStyleCTA(btn, active) {
    if (!btn) return;

    btn.className = 'btn-primary full';
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.justifyContent = 'center';
    btn.style.width = '100%';
    btn.style.minHeight = '56px';
    btn.style.borderRadius = '22px';
    btn.style.fontWeight = '900';
    btn.style.letterSpacing = '.14em';
    btn.style.textTransform = 'uppercase';
    btn.style.border = active ? '1px solid #050505' : '1px solid #CEC8BE';
    btn.style.background = active ? 'linear-gradient(180deg,#151515 0%,#050505 100%)' : '#CEC8BE';
    btn.style.color = active ? '#fff' : '#756F66';
    btn.style.boxShadow = active ? '0 18px 40px rgba(10,10,10,.24)' : 'none';
    btn.style.opacity = '1';
    btn.style.cursor = active ? 'pointer' : 'not-allowed';
}

function bk_hasServiceSelectedUI() {
    const selectedCard = document.querySelector('#bk_serviceMenu .service-card.selected, #bk_serviceMenu .selected, #bk_serviceMenu [data-selected="true"]');
    const checkedInput = document.querySelector('#bk_serviceMenu input[type="checkbox"]:checked, #bk_serviceMenu input[type="radio"]:checked');
    const positiveQty = Array.from(document.querySelectorAll('#bk_serviceMenu input[type="number"]'))
        .some(el => Number(el.value || 0) > 0);

    return !!(selectedCard || checkedInput || positiveQty);
}

function bk_hasTimeSelectedUI() {
    const hiddenTime = document.getElementById('bk_time')?.value || '';
    const selectedSlot = document.querySelector('#bk_slots .slot-btn.selected, #bk_slots button.selected, #bk_slots .active');
    return !!(hiddenTime || selectedSlot);
}

function bk_finalEnsureTimeCTA() {
    const slotsContainer = document.getElementById('bk_slotsContainer');
    const slots = document.getElementById('bk_slots');
    if (!slotsContainer && !slots) return null;

    let btn = document.getElementById('btnToConfirm');

    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'btnToConfirm';
        btn.type = 'button';
    }

    btn.textContent = 'Continue →';
    btn.onclick = function () {
        if (btn.disabled) return;
        goToStep('screen-confirm');
    };

    let wrap = document.getElementById('bk_timeContinueWrap');

    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'bk_timeContinueWrap';
        wrap.className = 'step-footer bk-time-continue';
        wrap.style.cssText = 'margin:28px 0 140px;width:100%;display:block;background:transparent;border:none;box-shadow:none;padding:0;';
    }

    if (!wrap.contains(btn)) wrap.appendChild(btn);

    const anchor = slotsContainer || slots;
    if (anchor && (wrap.parentElement !== anchor.parentElement || wrap.previousElementSibling !== anchor)) {
        anchor.insertAdjacentElement('afterend', wrap);
    }

    return btn;
}

function bk_finalSyncCTAs() {
    const stickyBar = document.getElementById('bk_stickyBar');
    if (stickyBar) stickyBar.classList.add('thuraya-option-a-sticky');

    // SERVICE STEP: keep existing button in sync for accessibility; sticky bar is the primary visible control.
    const serviceBtn = document.getElementById('btnToTech');
    if (serviceBtn) {
        const active = bk_hasServiceSelectedUI();

        serviceBtn.textContent = 'Continue →';
        serviceBtn.disabled = !active;
        serviceBtn.onclick = function () {
            if (!active) return;
            goToStep('screen-technician');
        };

        bk_finalStyleCTA(serviceBtn, active);
    }

    // TIME STEP: ensure button exists below available times.
    const timeBtn = bk_finalEnsureTimeCTA();
    if (timeBtn) {
        const active = bk_hasTimeSelectedUI();

        timeBtn.textContent = 'Continue →';
        timeBtn.disabled = !active;
        timeBtn.onclick = function () {
            if (!active) return;
            goToStep('screen-confirm');
        };

        bk_finalStyleCTA(timeBtn, active);
    }
}
// ── END THURAYA FINAL CTA PATCH ───────────────────────────

function bk_ensureServiceInlineContinue() {
    const menu = document.getElementById('bk_serviceMenu');
    if (!menu) return null;

    let wrap = document.getElementById('bk_serviceContinueWrap');
    let btn = document.getElementById('btnToTechInline');

    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'bk_serviceContinueWrap';
        wrap.style.cssText = [
            'width:100%',
            'display:none',
            'margin:26px 0 150px',
            'padding:0',
            'background:transparent',
            'border:0',
            'box-shadow:none'
        ].join(';');
    }

    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'btnToTechInline';
        btn.type = 'button';
        btn.className = 'btn-primary full';
        btn.textContent = 'Continue →';
        btn.style.cssText = [
            'width:100%',
            'min-height:56px',
            'border-radius:22px',
            'font-weight:900',
            'letter-spacing:.14em',
            'text-transform:uppercase'
        ].join(';');
    }

    if (!wrap.contains(btn)) wrap.appendChild(btn);
    if (wrap.parentElement !== menu.parentElement || wrap.previousElementSibling !== menu) {
        menu.insertAdjacentElement('afterend', wrap);
    }

    return { wrap, btn };
}

function bk_styleInlineServiceCTA(btn, active) {
    if (!btn) return;
    btn.disabled = !active;
    btn.style.border = active ? '1px solid #050505' : '1px solid #CEC8BE';
    btn.style.background = active ? 'linear-gradient(180deg,#151515 0%,#050505 100%)' : '#CEC8BE';
    btn.style.color = active ? '#fff' : '#756F66';
    btn.style.boxShadow = active ? '0 18px 40px rgba(10,10,10,.20)' : 'none';
    btn.style.cursor = active ? 'pointer' : 'not-allowed';
    btn.onclick = function(){
        if (!btn.disabled) goToStep('screen-technician');
    };
}

function bk_updateStickyBarOptionA() {
    const bar = document.getElementById('bk_stickyBar');
    const empty = document.getElementById('bk_stickyEmpty');
    const full = document.getElementById('bk_stickyFull');
    const oldStickyBtn = document.getElementById('btnToTech');

    // Luxury minimal mode: remove the bottom instant summary card completely.
    if (bar) bar.style.display = 'none';
    if (empty) empty.style.display = 'none';
    if (full) full.style.display = 'none';

    const selected = bk_selectedServices || [];
    const active = selected.length > 0;

    // Keep the original sticky button disabled/hidden for safety, but do not use it visually.
    if (oldStickyBtn) {
        oldStickyBtn.disabled = !active;
        oldStickyBtn.onclick = function(){ if (active) goToStep('screen-technician'); };
    }

    // Provide a clean inline Continue button below the menu instead of the bulky summary card.
    const inline = bk_ensureServiceInlineContinue();
    if (inline) {
        inline.wrap.style.display = active ? 'block' : 'none';
        inline.wrap.classList.toggle('th-visible', active);
        bk_styleInlineServiceCTA(inline.btn, active);
    }
}

function updateBreakdown() {
    bk_updateStickyBarOptionA();
    bk_finalSyncCTAs();
}


window.bk_clearAllSelections = function() {
    bk_selectedServices = [];
    document.querySelectorAll('#bk_serviceMenu input[type="radio"], #bk_serviceMenu input[type="checkbox"]')
        .forEach(el => { el.checked = false; });
    document.querySelectorAll('#bk_serviceMenu .service-card')
        .forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('#bk_serviceMenu input[type="number"]')
        .forEach(el => { el.value = 0; });
    updateBreakdown();
};

window.switchDept = function(dept, btn) {
    bk_selectedDept = dept;
    document.querySelectorAll('.dept-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderMenuForDept(dept);
};

// ── Load Technicians ──────────────────────────────────────

async function loadTechs() {
    try {
        // Phase 5.5E Availability Alignment:
        // Do NOT pre-filter technicians by today's Calendar_Blocks here.
        // Availability depends on the booking date selected by the client, not only today.
        // availability.js handles date-specific blocks, leave, schedules and appointment conflicts.
        const usersSnap = await db.collection('Users').get();

        bk_techs = [];
        usersSnap.forEach(doc => {
            const d = doc.data();
            const roles = (Array.isArray(d.roles) ? d.roles : [d.role || '']).map(r => (r || '').toLowerCase());
            const isTech = roles.some(r => r.includes('tech'));
            if (!isTech) return;

            // Hide techs marked invisible to clients.
            if (d.visibleToClients === false || !window.ThurayaAvailabilitySchedulePolicy.technicianAssignable(d)) return;

            bk_techs.push({
                email: doc.id,
                name: d.name || doc.id,
                // Therapy assignment comes from Staff App.
                // Existing records without this field are treated as Both for safety.
                therapyTypes: d.therapyTypes || d.therapyType || d.therapy || ['hand', 'foot']
            });
        });

        console.log('Client booking techs loaded:', bk_techs.length, bk_techs.map(t => t.name || t.email));
    } catch (e) {
        console.error('Client booking loadTechs failed:', e);
        bk_techs = [];
    }
}

// ── Therapy-based technician filtering ────────────────────
// Staff App saves therapyTypes as ['hand'], ['foot'], or ['hand','foot'].
// Legacy / unassigned technicians are treated as both to avoid disrupting operations.
function bk_normalizeTherapyTypes(value) {
    let raw = value;
    if (!raw) raw = ['hand', 'foot'];
    if (!Array.isArray(raw)) raw = [raw];

    const out = new Set();
    raw.forEach(v => {
        const t = String(v || '').trim().toLowerCase();
        if (!t) return;
        if (t === 'both' || t === 'hand & foot' || t === 'hand/foot') {
            out.add('hand');
            out.add('foot');
        } else if (t.includes('hand')) {
            out.add('hand');
        } else if (t.includes('foot') || t.includes('feet')) {
            out.add('foot');
        }
    });

    if (!out.size) {
        out.add('hand');
        out.add('foot');
    }
    return Array.from(out);
}

function bk_getRequiredTherapyTypes() {
    const required = new Set();

    (bk_selectedServices || []).forEach(s => {
        const dept = String(s.dept || '').toLowerCase();
        if (dept.includes('hand')) required.add('hand');
        if (dept.includes('foot')) required.add('foot');
    });

    if (!required.size) {
        const dept = String(bk_selectedDept || '').toLowerCase();
        if (dept.includes('foot')) required.add('foot');
        else required.add('hand');
    }

    return Array.from(required);
}

function bk_techMatchesSelectedTherapy(tech) {
    const techTypes = bk_normalizeTherapyTypes(tech?.therapyTypes);
    const required = bk_getRequiredTherapyTypes();
    return required.every(t => techTypes.includes(t));
}

function bk_getEligibleTechsForSelectedServices() {
    return (bk_techs || []).filter(bk_techMatchesSelectedTherapy);
}

// ── Technician selection ──────────────────────────────────

window.selectTechOption = function(option) {
    const anyCard  = document.getElementById('techCard_any');
    const specCard = document.getElementById('techCard_specific');
    const anyCheck = document.getElementById('techCheck_any');
    const specCheck= document.getElementById('techCheck_specific');
    const panel    = document.getElementById('techSelectPanel');
    const modeEl   = document.getElementById('bk_techMode');

    if (option === 'any') {
        anyCard.classList.add('selected');
        specCard.classList.remove('selected');
        anyCheck.style.opacity  = '1';
        specCheck.style.opacity = '0';
        panel.style.display = 'none';
        modeEl.value = 'any';
        document.getElementById('bk_techEmail').value = '';
        document.getElementById('bk_techName').value  = '';
    } else {
        anyCard.classList.remove('selected');
        specCard.classList.add('selected');
        anyCheck.style.opacity  = '0';
        specCheck.style.opacity = '1';
        panel.style.display = 'block';
        modeEl.value = 'specific';
        renderTechList();
    }
};

function renderTechList() {
    const listEl = document.getElementById('bk_techList');
    const eligibleTechs = bk_getEligibleTechsForSelectedServices();
    if (!eligibleTechs.length) {
        listEl.innerHTML = '<p style="color:var(--text-muted);font-size:0.875rem;text-align:center;padding:16px;">No technicians are assigned to this therapy yet. Choose Any Available or contact THURAYA.</p>';
        return;
    }
    listEl.innerHTML = eligibleTechs.map(t => {
        const initial = (t.name || '?')[0].toUpperCase();
        const selectedEmail = document.getElementById('bk_techEmail').value;
        const isSelected = selectedEmail === t.email;
        return `
            <div class="tech-item ${isSelected ? 'selected' : ''}" onclick="selectSpecificTech('${t.email}', '${t.name}')">
                <div class="tech-avatar">${initial}</div>
                <span>${t.name}</span>
                ${isSelected ? '<span style="margin-left:auto;color:var(--gold);font-weight:700;">✓</span>' : ''}
            </div>`;
    }).join('');
}

window.selectSpecificTech = function(email, name) {
    document.getElementById('bk_techEmail').value = email;
    document.getElementById('bk_techName').value  = name;
    renderTechList();
};

// ── Date & Time Slots ─────────────────────────────────────
// HF18: Unified occupied-slot availability for Client App.
// The slot list now uses the same live appointment state that blocks confirmation,
// so already-booked technician windows are hidden before the client reaches review.

function bk_normAvailKey(value) {
    return String(value || '').trim().toLowerCase();
}

function bk_getTechIdentityKeys(tech) {
    const keys = new Set();
    if (!tech) return keys;
    [tech.email, tech.name, tech.id, tech.uid].forEach(v => {
        const k = bk_normAvailKey(v);
        if (k) keys.add(k);
    });
    return keys;
}

function bk_keysForTechEmail(email) {
    const tech = (bk_techs || []).find(t => bk_normAvailKey(t.email) === bk_normAvailKey(email));
    const keys = bk_getTechIdentityKeys(tech);
    const raw = bk_normAvailKey(email);
    if (raw) keys.add(raw);
    return Array.from(keys);
}

function bk_keysForAppointmentTech(a = {}) {
    const keys = new Set();
    [
        a.assignedTechEmail,
        a.techEmail,
        a.technicianEmail,
        a.staffEmail,
        a.assignedTo,
        a.assignedTechName,
        a.techName,
        a.technicianName,
        a.staffName
    ].forEach(v => {
        const k = bk_normAvailKey(v);
        if (k) keys.add(k);
    });

    // If the appointment only stored a display name, connect it to the live tech email.
    (bk_techs || []).forEach(t => {
        const tName = bk_normAvailKey(t.name);
        const tEmail = bk_normAvailKey(t.email);
        if ((tName && keys.has(tName)) || (tEmail && keys.has(tEmail))) {
            bk_getTechIdentityKeys(t).forEach(k => keys.add(k));
        }
    });

    return Array.from(keys);
}

function bk_isBlockingAvailabilityStatus(status) {
    const s = String(status || 'Scheduled').trim().toLowerCase();
    if (!s) return true;

    // These states must not hold client-facing availability.
    const released = new Set([
        'cancelled', 'canceled', 'no show', 'no-show', 'noshow',
        'closed', 'completed', 'complete', 'paid', 'checked out',
        'checkout complete', 'ready for payment', 'void', 'deleted', 'archived'
    ]);
    if (released.has(s)) return false;

    // Everything operationally active still blocks the slot.
    return true;
}

function bk_getAppointmentStartMins(a = {}) {
    const raw = a.timeString || a.startTime || a.start || a.appointmentTime || '';
    if (typeof raw === 'number') return raw;
    return timeToMins(String(raw || '').slice(0, 5));
}

function bk_getAppointmentDurationMins(a = {}) {
    const candidates = [a.bookedDuration, a.duration, a.durationMins, a.totalDuration, a.serviceDuration];
    for (const v of candidates) {
        const n = parseInt(v, 10);
        if (Number.isFinite(n) && n > 0) return n;
    }
    return 30;
}

function bk_addBusyInterval(busyByKey, keys, start, end, source) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
    (keys || []).forEach(k => {
        const key = bk_normAvailKey(k);
        if (!key) return;
        if (!busyByKey[key]) busyByKey[key] = [];
        busyByKey[key].push({ start, end, source: source || 'appointment' });
    });
}

function bk_intervalFreeForTech(busyByKey, techEmail, start, end) {
    const keys = bk_keysForTechEmail(techEmail);
    const intervals = [];
    keys.forEach(k => (busyByKey[bk_normAvailKey(k)] || []).forEach(i => intervals.push(i)));
    return intervals.every(b => end <= b.start || start >= b.end);
}

async function bk_buildBusyByTechForDate(date, options = {}) {
    const busyByKey = {};
    if (!date) return busyByKey;

    // Appointments are the source of truth for future client-facing bookings.
    const snap = await db.collection('Appointments')
        .where('dateString', '==', date)
        .get(options.requireFresh ? { source: 'server' } : undefined);

    snap.forEach(doc => {
        const a = { id: doc.id, ...(doc.data() || {}) };
        if (!bk_isBlockingAvailabilityStatus(a.status)) return;

        const keys = bk_keysForAppointmentTech(a);
        if (!keys.length) return;

        const start = bk_getAppointmentStartMins(a);
        const duration = bk_getAppointmentDurationMins(a);
        bk_addBusyInterval(busyByKey, keys, start, start + duration, 'Appointments');
    });

    // Active_Jobs can hold live occupied time after check-in. If client rules block access,
    // this safely falls back to Appointments only.
    try {
        const activeSnap = await db.collection('Active_Jobs')
            .where('dateString', '==', date)
            .get(options.requireFresh ? { source: 'server' } : undefined);

        activeSnap.forEach(doc => {
            const j = { id: doc.id, ...(doc.data() || {}) };
            if (!bk_isBlockingAvailabilityStatus(j.status || j.jobStatus || 'In Progress')) return;

            const keys = bk_keysForAppointmentTech(j);
            if (!keys.length) return;

            const start = bk_getAppointmentStartMins(j);
            const duration = bk_getAppointmentDurationMins(j);
            bk_addBusyInterval(busyByKey, keys, start, start + duration, 'Active_Jobs');
        });
    } catch (e) {
        if (options.requireFresh) throw new Error('Live availability could not be verified. Please try again.');
        console.warn('Active_Jobs availability read skipped:', e);
    }

    return busyByKey;
}

window.bk_generateSlots = async function() {
    const date    = document.getElementById('bk_date').value;
    const timeEl  = document.getElementById('bk_time');
    const slotsEl = document.getElementById('bk_slots');
    const container = document.getElementById('bk_slotsContainer');
    const nextBtn = document.getElementById('btnToConfirm');

    if (timeEl) timeEl.value = '';
    if (nextBtn) nextBtn.disabled = true;

    if (!date) { if (container) container.style.display = 'none'; return; }
    if (date < todayStr) {
        container.style.display = 'block';
        slotsEl.innerHTML = '<p style="color:var(--error);font-size:0.875rem;">Cannot book in the past.</p>';
        return;
    }

    const totalMins = bk_selectedServices.reduce((s, x) => s + (Number(x.dur || 0) * (x.qty || 1)), 0);
    if (totalMins === 0) {
        container.style.display = 'none';
        toast('Select at least one service first.', 'warning');
        return;
    }

    const mode = document.getElementById('bk_techMode').value;
    const specificEmail = document.getElementById('bk_techEmail').value;
    const eligibleTechs = bk_getEligibleTechsForSelectedServices();
    const techsToCheck = mode === 'specific' && specificEmail
        ? (eligibleTechs.some(t => bk_normAvailKey(t.email) === bk_normAvailKey(specificEmail)) ? [specificEmail] : [])
        : eligibleTechs.map(t => t.email);

    if (!techsToCheck.length) {
        container.style.display = 'none';
        toast('No technicians assigned to the selected therapy are available. Please choose another service or contact THURAYA.', 'warning');
        return;
    }

    container.style.display = 'block';
    slotsEl.innerHTML = '<div class="loading-pulse">Checking live availability...</div>';

    try {
        const busyByKey = await bk_buildBusyByTechForDate(date);

        const openTime = 8 * 60, closeTime = 20 * 60, interval = 30;
        const now = new Date();
        const curMins = now.getHours() * 60 + now.getMinutes();
        const isToday = date === todayStr;

        const slotMap = {};
        for (let t = openTime; t + totalMins <= closeTime; t += interval) {
            if (isToday && t <= curMins) continue;
            const slotEnd = t + totalMins;
            techsToCheck.forEach(email => {
                if (bk_intervalFreeForTech(busyByKey, email, t, slotEnd)) {
                    if (!slotMap[t]) slotMap[t] = [];
                    slotMap[t].push(email);
                }
            });
        }

        const slots = Object.keys(slotMap).map(Number).sort((a, b) => a - b);
        if (!slots.length) {
            slotsEl.innerHTML = '<p style="color:var(--error);font-size:0.875rem;">No available times for this date. Try a different date.</p>';
            return;
        }

        slotsEl.innerHTML = slots.map(t => {
            const hrs  = Math.floor(t / 60), mins = t % 60;
            const ampm = hrs >= 12 ? 'PM' : 'AM';
            const h12  = hrs % 12 || 12;
            const mm   = String(mins).padStart(2, '0');
            const t24  = `${String(hrs).padStart(2,'0')}:${mm}`;
            const techList = JSON.stringify(slotMap[t]);
            return `<button class="slot-btn" data-time="${t24}" data-techs='${techList}'
                        onclick="bk_selectSlot('${t24}', this)">${h12}:${mm} ${ampm}</button>`;
        }).join('');

    } catch (e) {
        slotsEl.innerHTML = `<p style="color:var(--error);font-size:0.875rem;">Error loading slots: ${e.message}</p>`;
    }
};

function timeToMins(str) {
    if (!str) return 0;
    const parts = String(str).split(':').map(Number);
    const h = Number(parts[0]) || 0;
    const m = Number(parts[1]) || 0;
    return h * 60 + m;
}

const BK_SAME_DAY_BOOKING_LEAD_MINS = 10;

function bk_dynamicTodayStr() {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
}

function bk_currentMins() {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
}

function bk_isPastOrTooSoonSlot(date, time) {
    if (!date || !time) return false;
    const today = bk_dynamicTodayStr();
    if (date < today) return true;
    if (date > today) return false;
    return timeToMins(time) <= bk_currentMins() + BK_SAME_DAY_BOOKING_LEAD_MINS;
}

window.bk_selectSlot = function(time, btn) {
    document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    document.getElementById('bk_time').value = time;

    const mode = document.getElementById('bk_techMode').value;
    if (mode === 'any') {
        try {
            const available = JSON.parse(btn.getAttribute('data-techs') || '[]');
            if (available.length) {
                const assignedEmail = available[0];
                const tech = bk_techs.find(t => bk_normAvailKey(t.email) === bk_normAvailKey(assignedEmail));
                document.getElementById('bk_techEmail').value = assignedEmail;
                document.getElementById('bk_techName').value  = tech?.name || assignedEmail;
            }
        } catch (e) { /* silent */ }
    }

    document.getElementById('btnToConfirm').disabled = false;
    setTimeout(bk_finalSyncCTAs, 40);
};

// ── goToStep override — confirm screen + sticky bar ───────
// NOTE: group-booking.js further wraps this to handle group confirm screen
window.goToStep = function(id) {
    if (id === 'screen-confirm') populateConfirmScreen();
    // Call the base navigation
    _screenHistory.push(id);
    showScreen(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (id === 'screen-services') updateBreakdown();
};

function populateConfirmScreen() {
    const services  = bk_selectedServices.map(s => `${s.name}${s.qty > 1 ? ' (x'+s.qty+')' : ''}`).join(', ');
    const techEmail = document.getElementById('bk_techEmail').value;
    const techName  = document.getElementById('bk_techName').value  || (techEmail ? techEmail : 'To be assigned');
    const date      = document.getElementById('bk_date').value;
    const time      = document.getElementById('bk_time').value;
    const totalMins = bk_selectedServices.reduce((s, x) => s + (x.dur * (x.qty || 1)), 0);
    let quote;
    const confirmButton = document.getElementById('btnConfirmBooking');
    try { quote = bk_priceSelection(bk_selectedServices, bk_activePromo); }
    catch (error) {
        document.getElementById('conf_total').textContent = 'Unavailable';
        document.getElementById('conf_priceBreakdown').textContent = error.message;
        if (confirmButton) confirmButton.disabled = true;
        return;
    }
    if (confirmButton) confirmButton.disabled = false;
    const { basePrice, grandTotal, taxLines, finalTotal, discountAmount } = quote;

    let dateFormatted = date;
    try { dateFormatted = new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' }); } catch(e) {}

    let timeFormatted = time;
    try {
        const [h, m] = time.split(':').map(Number);
        const ampm = h >= 12 ? 'PM' : 'AM';
        timeFormatted = `${h % 12 || 12}:${String(m).padStart(2,'0')} ${ampm}`;
    } catch (e) {}

    document.getElementById('conf_services').textContent = services || '—';
    document.getElementById('conf_tech').textContent     = techName;
    document.getElementById('conf_date').textContent     = dateFormatted;
    document.getElementById('conf_time').textContent     = timeFormatted;
    document.getElementById('conf_duration').textContent = totalMins + ' mins';

    let priceHtml = '';
    if (taxLines.length) {
        priceHtml += `<div class="confirm-row"><span class="confirm-label">Subtotal (ex. tax)</span><span class="confirm-value">${basePrice.toFixed(2)} GHC</span></div>`;
        taxLines.forEach(l => {
            priceHtml += `<div class="confirm-row"><span class="confirm-label">${quote.pricingMode === 'inclusive' ? 'Included:' : '+'} ${th_refEscape(l.name)} (${l.rate}%)</span><span class="confirm-value">${l.amount.toFixed(2)} GHC</span></div>`;
        });
    }

    if (bk_activePromo) {
        const disc = discountAmount;
        priceHtml += `<div class="confirm-row"><span class="confirm-label" style="color:var(--success);">🎟 ${bk_activePromo.code}</span><span class="confirm-value" style="color:var(--success);">−${disc.toFixed(2)} GHC</span></div>`;
    }
    document.getElementById('bk_discountAmount').value = discountAmount.toFixed(2);

    document.getElementById('conf_priceBreakdown').innerHTML = priceHtml;
    document.getElementById('conf_total').textContent = finalTotal.toFixed(2) + ' GHC';
    bk_showSlotHoldNotice();
}

// ── Promo code ────────────────────────────────────────────

window.bk_togglePromoInput = function() {
    const panel  = document.getElementById('promoInputPanel');
    const btn    = document.getElementById('btnTogglePromo');
    const isOpen = panel.style.display !== 'none';
    if (isOpen) {
        panel.style.display = 'none';
        btn.textContent = '🎟 I have a promo code';
        bk_activePromo = null;
        document.getElementById('bk_promoCode').value    = '';
        document.getElementById('bk_promoId').value      = '';
        document.getElementById('bk_promoCodeVal').value = '';
        document.getElementById('bk_discountAmount').value = '0';
        const statusEl = document.getElementById('bk_promoStatus');
        if (statusEl) statusEl.style.display = 'none';
        populateConfirmScreen();
    } else {
        panel.style.display = 'block';
        btn.textContent = '✕ Remove promo code';
        document.getElementById('bk_promoCode').focus();
    }
};

window.bk_applyPromo = async function() {
    const btn  = document.getElementById('btnApplyBkPromo');
    const code = (document.getElementById('bk_promoCode')?.value || '').trim().toUpperCase();
    if (!code) { bk_showPromoStatus('Enter a promo code first.', false); return; }

    setBtnLoading(btn, true);
    try {
        const snap = await db.collection('Promos')
            .where('code', '==', code)
            .limit(1)
            .get();

        if (snap.empty) { bk_showPromoStatus('Code not found. Please check and try again.', false); return; }

        const doc   = snap.docs[0];
        const promo = doc.data();

        const isActive = promo.active === true || promo.active === 'true';
        if (!isActive) { bk_showPromoStatus('This code is no longer active.', false); return; }

        if (promo.expiresAt) {
            const exp = promo.expiresAt.toDate ? promo.expiresAt.toDate() : new Date(promo.expiresAt);
            if (exp < new Date()) { bk_showPromoStatus('This code has expired.', false); return; }
        }

        if (promo.maxUses && (promo.usedCount || 0) >= promo.maxUses) {
            bk_showPromoStatus('This code has reached its usage limit.', false); return;
        }

        bk_activePromo = { id: doc.id, code: promo.code, type: promo.type || 'percent', value: parseFloat(promo.value || 0) };
        document.getElementById('bk_promoId').value      = doc.id;
        document.getElementById('bk_promoCodeVal').value = promo.code;

        const label = promo.type === 'percent' ? `${promo.value}% off` : `${parseFloat(promo.value).toFixed(2)} GHC off`;
        bk_showPromoStatus(`✓ "${promo.description || code}" applied — ${label}`, true);
        populateConfirmScreen();

    } catch (e) {
        bk_showPromoStatus('Error: ' + e.message, false);
    } finally {
        setBtnLoading(btn, false);
    }
};

function bk_showPromoStatus(msg, success) {
    const el = document.getElementById('bk_promoStatus');
    if (!el) return;
    el.textContent = msg;
    el.style.color = success ? 'var(--success)' : 'var(--error)';
    el.style.display = 'block';
}


// ── Phase 9B.2: Book for Someone Else ──────────────────────
window.bk_toggleBookForSomeone = function() {
    const isSomeoneElse = document.getElementById('bookForSomeone')?.checked === true;
    const panel = document.getElementById('bookForSomeonePanel');
    const myselfLabel = document.getElementById('bookForMyselfLabel');
    const someoneLabel = document.getElementById('bookForSomeoneLabel');

    if (panel) panel.style.display = isSomeoneElse ? 'block' : 'none';
    if (myselfLabel) myselfLabel.classList.toggle('active', !isSomeoneElse);
    if (someoneLabel) someoneLabel.classList.toggle('active', isSomeoneElse);
};

function bk_getBookForDetails() {
    const isSomeoneElse = document.getElementById('bookForSomeone')?.checked === true;
    const profileLegacyPhone = window.bkPhoneLegacyFromClientData
        ? window.bkPhoneLegacyFromClientData(bk_clientProfile || {})
        : (bk_clientProfile?.phone || '');

    const base = {
        bookingFor: isSomeoneElse ? 'someone_else' : 'myself',
        paymentResponsibility: isSomeoneElse
            ? (document.getElementById('paymentResponsibility')?.value || 'recipient')
            : 'booker',
        paymentStatus: isSomeoneElse && (document.getElementById('paymentResponsibility')?.value === 'recipient')
            ? 'pay_at_checkout'
            : 'pending_or_paid_by_booker'
    };

    if (!isSomeoneElse) {
        return {
            ...base,
            recipientName: bk_clientProfile?.name || '',
            recipientPhone: profileLegacyPhone,
            recipientNote: '',
            bookedByName: bk_clientProfile?.name || '',
            bookedByPhone: profileLegacyPhone,
            bookedByEmail: bk_isGuest ? '' : (bk_currentUser?.email || '')
        };
    }

    const recipientName = (document.getElementById('recipientName')?.value || '').trim();
    const rawRecipientPhone = (document.getElementById('recipientPhone')?.value || '').trim();
    const recipientPhoneInfo = window.bkPhoneNormalizeFlexible
        ? window.bkPhoneNormalizeFlexible(rawRecipientPhone, bk_clientProfile?.countryIso2 || 'GH')
        : null;
    const recipientPhone = recipientPhoneInfo?.valid ? recipientPhoneInfo.legacyPhone : rawRecipientPhone;
    const recipientNote = (document.getElementById('recipientNote')?.value || '').trim();

    return {
        ...base,
        recipientName,
        recipientPhone,
        recipientPhoneValid: recipientPhoneInfo ? recipientPhoneInfo.valid : String(rawRecipientPhone || '').replace(/\D/g, '').length >= 10,
        recipientPhoneError: recipientPhoneInfo?.error || '',
        recipientNote,
        bookedByName: bk_clientProfile?.name || '',
        bookedByPhone: profileLegacyPhone,
        bookedByEmail: bk_isGuest ? '' : (bk_currentUser?.email || '')
    };
}

function bk_validateBookForDetails() {
    const details = bk_getBookForDetails();

    if (details.bookingFor !== 'someone_else') return details;

    if (!details.recipientName) {
        toast('Please enter the recipient full name.', 'warning');
        document.getElementById('recipientName')?.focus();
        return null;
    }

    if (!details.recipientPhoneValid) {
        toast(details.recipientPhoneError || 'Please enter a valid recipient phone number.', 'warning');
        document.getElementById('recipientPhone')?.focus();
        return null;
    }

    return details;
}


// ── Phase 9C: Smart Availability Engine ─────────────────────
async function bk_hasSlotConflict(techEmail, date, time) {
    if (!date || !time) return false;

    // If technician is not assigned, do not block; staff can assign later.
    if (!techEmail || techEmail === 'any' || techEmail === 'ANY') return false;

    const totalMins = bk_selectedServices.reduce((s, x) => s + (Number(x.dur || 0) * (x.qty || 1)), 0) || 30;
    const start = timeToMins(time);
    const end = start + totalMins;

    try {
        const busyByKey = await bk_buildBusyByTechForDate(date);
        return !bk_intervalFreeForTech(busyByKey, techEmail, start, end);
    } catch (e) {
        console.warn('Phase 9C interval conflict check failed:', e);

        // Conservative fallback: exact-time conflict only, with all blocking statuses filtered locally.
        try {
            const fallback = await db.collection('Appointments')
                .where('dateString', '==', date)
                .where('timeString', '==', time)
                .limit(50)
                .get();

            let conflict = false;
            fallback.forEach(doc => {
                const a = { id: doc.id, ...(doc.data() || {}) };
                if (!bk_isBlockingAvailabilityStatus(a.status)) return;
                const apptKeys = bk_keysForAppointmentTech(a).map(bk_normAvailKey);
                const techKeys = bk_keysForTechEmail(techEmail).map(bk_normAvailKey);
                if (techKeys.some(k => apptKeys.includes(k))) conflict = true;
            });

            return conflict;
        } catch (fallbackError) {
            console.warn('Phase 9C fallback conflict check failed:', fallbackError);
            toast('We could not verify this slot. Please try again.', 'error');
            return true;
        }
    }
}

function bk_showSlotHoldNotice() {
    const confirmBtn = document.getElementById('btnConfirmBooking');
    if (!confirmBtn || document.getElementById('bkSlotHoldNotice')) return;

    const notice = document.createElement('div');
    notice.id = 'bkSlotHoldNotice';
    notice.className = 'slot-hold-notice';
    notice.innerHTML = '⚡ We will re-check this slot before confirming to prevent double bookings.';

    confirmBtn.insertAdjacentElement('beforebegin', notice);
}


// ── Confirm Booking ───────────────────────────────────────

// Existing trusted quote and booking callable contracts, supplied by the
// isolated review host. The request identity survives an ambiguous response.
const bk_trustedInFlight = new Set();
const bk_trustedBookingKey=(scope,kind)=>'thuraya.booking.review.'+scope+':'+kind;
function bk_hasPendingTrustedBooking(kind){
    const api=window.ThurayaTrustedClientBooking;
    const scope=api?.sessionScope?.();
    if (scope) api.clearSettledReview?.(kind);
    return Boolean(scope&&sessionStorage.getItem(bk_trustedBookingKey(scope,kind)));
}

function bk_verifyTrustedBookingReceipt(request,result){
        if(!Array.isArray(result?.appointments)||result.appointments.length!==request.members.length||
           new Set(result.appointments.map(row=>row.id)).size!==request.members.length||
           result.appointments.some((row,i)=>!row.id||row.status!=='Scheduled'||row.assignedTechEmail!==request.members[i].techEmail||
            row.dateString!==request.members[i].date||row.timeString!==request.members[i].time||row.bookedDuration!==request.members[i].duration||
            (row.amountDueMinor??ThurayaClientTax.minor(request.kind==='group'?row.amountDue:row.finalTotal))!==request.members[i].dueMinor||
            (request.kind==='group'&&(!result.groupId||row.groupId!==result.groupId||row.billingMode!==request.billingMode))))
            throw Error('Booking receipt could not be verified. Reconcile the original request.');
    return result;
}

async function bk_submitTrustedReviewedBooking(request, validateNewBooking){
    const api=window.ThurayaTrustedClientBooking;
    if(!api?.quote||!api?.submit||!api?.sessionScope)throw Error('Trusted booking is unavailable.');
    const scope=api.sessionScope();
    if(!scope)throw Error('Booking session is unavailable.');
    const key=bk_trustedBookingKey(scope,request.kind);
    if(bk_trustedInFlight.has(key))throw Error('Booking confirmation is already in progress.');
    bk_trustedInFlight.add(key);
    try{
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(request)));
        const payload=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
        if(scope!==api.sessionScope())throw Error('Booking session changed.');
        api.clearSettledReview?.(request.kind);
        const saved=sessionStorage.getItem(key);
        let pending=saved?JSON.parse(saved):null;
        if(pending?.attempted&&pending.payload!==payload)throw Error('An earlier booking is unresolved. Use Booking recovery to check the saved request.');
        if(!pending||pending.payload!==payload){
            await validateNewBooking();
            for (const member of request.members) {
                const verdict = window.ThurayaMenuHierarchy.validateSelection(member.services,bk_menuServices);
                if (verdict) throw Error(verdict);
            }
            const reply=await api.quote({...request,channel:'client'});
            if(scope!==api.sessionScope())throw Error('Booking session changed.');
            if(!reply?.priceQuote?.menuSourceVersions||reply.financials?.length!==request.members.length||
               reply.financials.some((quote,i)=>quote.amountDueMinor!==request.members[i].dueMinor||quote.bookedDuration!==request.members[i].duration))
                throw Error('Published price or duration changed. Review the booking again.');
            const requestId=await window.ThurayaOrdinaryStaging.allocate('bookingRequest');
            pending={payload,priceQuote:reply.priceQuote,requestId,attempted:false};
        }
        sessionStorage.setItem(key,JSON.stringify(pending));
        const result=await api.submit({...request,requestId:pending.requestId,priceQuote:pending.priceQuote},()=>{
            pending.attempted=true;
            sessionStorage.setItem(key,JSON.stringify(pending));
        });
        if(scope!==api.sessionScope())throw Error('Booking session changed. Reconcile the original request.');
        if(['NOT_COMMITTED_STALE_REVIEW','NOT_COMMITTED_RETIRED'].includes(result?.outcome)&&result.requestId===pending.requestId){
            sessionStorage.removeItem(key);
            throw Error(result.outcome==='NOT_COMMITTED_RETIRED'
                ? 'The original request was closed without a booking. Review current availability.'
                : 'Published booking details changed. Review the selection again.');
        }
        bk_verifyTrustedBookingReceipt(request,result);
        await api.confirm?.(pending.requestId);
        sessionStorage.removeItem(key);
        return result;
    }finally{bk_trustedInFlight.delete(key);}
}
window.bk_confirmBooking = async function() {
    const btn = document.getElementById('btnConfirmBooking');

    if (!bk_clientProfile) { toast('Please complete your details before booking.', 'error'); return; }

    const techEmail = document.getElementById('bk_techEmail').value;
    const techName  = document.getElementById('bk_techName').value  || 'To be assigned';
    const date      = document.getElementById('bk_date').value;
    const time      = document.getElementById('bk_time').value;

    if (!date || !time) { toast('Please select a date and time.', 'warning'); return; }
    if (bk_isPastOrTooSoonSlot(date, time)) {
        toast('This time has passed. Please choose a later available time.', 'warning');
        try { if (typeof bk_generateSlots === 'function') await bk_generateSlots(); } catch(e) {}
        return;
    }
    if (!bk_selectedServices.length) { toast('Please select at least one service.', 'warning'); return; }

    
if(window.bk_earlyBookFor==='someone_else'){
    document.getElementById('bookForSomeone').checked = true;
}
const bookForDetails = bk_validateBookForDetails();

    if (!bookForDetails) return;

    const clientLegacyPhone = window.bkPhoneLegacyFromClientData
        ? window.bkPhoneLegacyFromClientData(bk_clientProfile || {})
        : (bk_clientProfile.phone || '');

    const services  = bk_selectedServices.map(s => `${s.name}${s.qty > 1 ? ' (x'+s.qty+')' : ''}`).join(', ');
    const totalMins = bk_selectedServices.reduce((s, x) => s + (x.dur * (x.qty || 1)), 0);
    let quote;
    try { quote = bk_priceSelection(bk_selectedServices, bk_activePromo); }
    catch (error) { toast(error.message, 'error'); return; }
    const { grandTotal, discountAmount } = quote;

    setBtnLoading(btn, true, 'Confirm Booking');
    try {
        bk_assertCurrentQuote(quote, bk_selectedServices, bk_activePromo);
        const committed=await bk_submitTrustedReviewedBooking({kind:'individual',guest:bk_isGuest===true,
            promoCode:document.getElementById('bk_promoCodeVal').value||'',
            contact:{name:bk_clientProfile.name,phone:clientLegacyPhone,bookingFor:bookForDetails.bookingFor,
                recipientName:bookForDetails.recipientName,recipientPhone:bookForDetails.recipientPhone,
                recipientNote:bookForDetails.recipientNote,paymentResponsibility:bookForDetails.paymentResponsibility},
            members:[{techEmail,date,time,duration:totalMins,dueMinor:ThurayaClientTax.minor(quote.finalTotal),
                services:bk_selectedServices.map(row=>({id:row.id,qty:row.qty||1}))}]},async()=>{
            if (typeof window.av_validateBookingAssignments !== 'function') throw new Error('Availability could not be verified. Please try again.');
            await window.av_validateBookingAssignments([{ techEmail, date, time, duration: totalMins }]);
            const conflict = await bk_hasSlotConflict(techEmail, date, time);
            if (conflict) throw Error('This time slot has just been booked. Please choose another time.');
        });
        bk_confirmedAppt=committed.appointments[0];

        try { bk_loadUpcomingAppointmentPreview(); } catch(e) {}

        populateSuccessScreen(bk_confirmedAppt);

        const viewBtn = document.querySelector('#screen-success .btn-outline');
        if (viewBtn) viewBtn.style.display = bk_isGuest ? 'none' : '';

        _screenHistory = ['screen-welcome', 'screen-booking-mode'];
        goToStep('screen-success');

    } catch (e) {
        toast('Booking failed: ' + e.message, 'error');
    } finally {
        setBtnLoading(btn, false, 'Confirm Booking');
    }
};

function populateSuccessScreen(appt) {
    document.getElementById('suc_services').textContent = appt.bookedService || '—';
    const successSub = document.querySelector('#screen-success .success-sub');
    if (successSub && appt.bookingFor === 'someone_else') {
        successSub.textContent = `Booking confirmed for ${appt.recipientName || 'the recipient'}. Payment: ${appt.paymentResponsibility === 'recipient' ? 'recipient pays at checkout' : 'booker pays'}.`;
    } else if (successSub) {
        successSub.textContent = 'We look forward to seeing you.';
    }
    const techDisplay = appt.assignedTechName && appt.assignedTechEmail ? appt.assignedTechName : 'To be assigned';
    document.getElementById('suc_tech').textContent = techDisplay;
    let dateFormatted = appt.dateString;
    try { dateFormatted = new Date(appt.dateString + 'T00:00:00').toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' }); } catch(e) {}
    let timeFormatted = appt.timeString;
    try {
        const [h, m] = appt.timeString.split(':').map(Number);
        timeFormatted = `${h % 12 || 12}:${String(m).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
    } catch(e) {}
    document.getElementById('suc_datetime').textContent = `${dateFormatted} at ${timeFormatted}`;
    document.getElementById('suc_total').textContent    = Number(appt.finalTotal ?? appt.grandTotal).toFixed(2) + ' GHC';
}

// ── Add to Calendar ───────────────────────────────────────

window.bk_addToCalendar = function() {
    if (!bk_confirmedAppt) return;
    const a = bk_confirmedAppt;
    const [year, month, day] = a.dateString.split('-').map(Number);
    const [h, m] = a.timeString.split(':').map(Number);
    const start = new Date(year, month - 1, day, h, m);
    const end   = new Date(start.getTime() + a.bookedDuration * 60000);
    const fmt = d => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE`
        + `&text=${encodeURIComponent('THURAYA — ' + a.bookedService)}`
        + `&dates=${fmt(start)}/${fmt(end)}`
        + `&details=${encodeURIComponent('Your Thuraya appointment. See you soon!')}`;
    window.open(url, '_blank');
};

// ── View My Bookings ──────────────────────────────────────

window.bk_viewMyBookings = async function() {
    goToStep('screen-mybookings');
    const listEl = document.getElementById('myBookingsList');
    if (!listEl) return;

    if (!bk_currentUser) {
        listEl.innerHTML = `
            <div class="th-bookings-empty">
                <div class="th-bookings-empty-icon">👤</div>
                <strong>Sign in to view your bookings</strong>
                <span>Your upcoming and past appointments will appear here.</span>
            </div>`;
        return;
    }

    listEl.innerHTML = '<div class="loading-pulse">Loading your bookings...</div>';

    try {
        const snap = await db.collection('Appointments')
            .where('clientEmail', '==', bk_currentUser.email)
            .get();

        if (snap.empty) {
            listEl.innerHTML = `
                <div class="th-bookings-empty">
                    <div class="th-bookings-empty-icon">✦</div>
                    <strong>No bookings yet</strong>
                    <span>When you book your first THURAYA visit, it will appear here.</span>
                    <button class="btn-primary full" onclick="goToStep('screen-booking-mode')">Book Your First Visit</button>
                </div>`;
            return;
        }

        const statusLabels = {
            'Scheduled':         { label: 'Upcoming',    cls: 'upcoming'  },
            'Confirmed':         { label: 'Upcoming',    cls: 'upcoming'  },
            'Arrived':           { label: 'Checked In',  cls: 'active'    },
            'In Progress':       { label: 'In Service',  cls: 'active'    },
            'Ready for Payment': { label: 'Wrapping Up', cls: 'active'    },
            'Closed':            { label: 'Completed',   cls: 'completed' },
            'Completed':         { label: 'Completed',   cls: 'completed' },
            'Cancelled':         { label: 'Cancelled',   cls: 'cancelled' },
            'No Show':           { label: 'Missed',      cls: 'cancelled' }
        };

        const now = new Date();
        const docs = [];
        snap.forEach(d => docs.push({ id: d.id, ...d.data() }));

        docs.forEach(a => {
            const dt = new Date(`${a.dateString || ''}T${a.timeString || '00:00'}`);
            a._dateObj = isNaN(dt.getTime()) ? null : dt;
            a._isUpcoming = a._dateObj ? a._dateObj >= now && !['Closed','Completed','Cancelled','No Show'].includes(a.status || '') : false;
        });

        const upcoming = docs
            .filter(a => a._isUpcoming)
            .sort((a, b) => (a._dateObj?.getTime() || 0) - (b._dateObj?.getTime() || 0));

        const history = docs
            .filter(a => !a._isUpcoming)
            .sort((a, b) => {
                const ak = (a.dateString || '') + (a.timeString || '');
                const bk = (b.dateString || '') + (b.timeString || '');
                return bk.localeCompare(ak);
            });

        function fmtDate(a) {
            try {
                return new Date((a.dateString || '') + 'T00:00:00').toLocaleDateString('en-GB', {
                    weekday:'short', day:'numeric', month:'short', year:'numeric'
                });
            } catch(e) { return a.dateString || '—'; }
        }

        function fmtTime(a) {
            try {
                const [hh, mm] = String(a.timeString || '').split(':').map(Number);
                return `${hh % 12 || 12}:${String(mm || 0).padStart(2,'0')} ${hh >= 12 ? 'PM' : 'AM'}`;
            } catch(e) { return a.timeString || '—'; }
        }

        function money(v) {
            const n = parseFloat(v || 0);
            return Number.isFinite(n) ? n.toFixed(2) : '0.00';
        }

        function card(a, featured=false) {
            const status = statusLabels[a.status] || { label: a.status || 'Booking', cls: 'upcoming' };
            const isGroup = a.isGroupBooking ? '<span class="th-booking-mini-pill">Group</span>' : '';
            const tech = a.assignedTechName || 'To be assigned';
            const service = a.bookedService || 'THURAYA service';
            let totalLabel = 'Total';
            let totalDisplay = money(a.finalTotal ?? a.grandTotal ?? a.bookedPrice ?? 0) + ' GHC';
            if (a.isGroupBooking) {
                totalLabel = 'Your payable share';
                try {
                    const present = keys => keys.filter(key => Object.hasOwn(a, key));
                    const original = present(['payableShare', 'amountDueByMember']);
                    const fields = present(['amountDue', ...original, 'totalGHC']);
                    const amounts = Object.fromEntries(fields.map(key => [key, ThurayaClientTax.minor(a[key])]));
                    if (!fields.length) throw new Error('GROUP_PAYABLE_UNAVAILABLE');
                    const shareKey = original[0] || fields[0];
                    const share = amounts[shareKey];
                    if (original.some(key => amounts[key] !== share)) throw new Error('GROUP_PAYABLE_CONFLICT');
                    const paidKeys = present(['paidAmount', 'amountPaid']);
                    const paid = paidKeys.map(key => ThurayaClientTax.minor(a[key]));
                    if (paid.some(value => value !== paid[0])) throw new Error('GROUP_PAID_CONFLICT');
                    const paidHistory = paid.some(value => value > 0) ||
                        String(a.paymentStatus || a.status || '').trim().toLowerCase() === 'paid';
                    // amountDue may be a remaining balance; totalGHC is also used
                    // as historical payment evidence. Neither alone proves the
                    // original responsibility of a paid record.
                    if (paidHistory && !original.length) throw new Error('GROUP_ORIGINAL_SHARE_UNAVAILABLE');
                    if (!paidHistory && Object.hasOwn(amounts, 'totalGHC') && amounts.totalGHC !== share) {
                        throw new Error('GROUP_PAYABLE_CONFLICT');
                    }
                    // Existing financial evidence accepts amountDue as a remaining
                    // balance when that balance plus recorded payment equals share.
                    if (Object.hasOwn(amounts, 'amountDue') && amounts.amountDue !== share &&
                        (!paid.length || ThurayaClientTax.minor(ThurayaClientTax.sum([a.amountDue, a[paidKeys[0]]])) !== share)) {
                        throw new Error('GROUP_PAYABLE_CONFLICT');
                    }
                    totalDisplay = ThurayaClientTax.money(a[shareKey]).toFixed(2) + ' GHC';
                } catch (error) {
                    totalDisplay = 'Unavailable';
                }
            }

            return `
                <article class="th-booking-card ${featured ? 'featured' : ''}">
                    <div class="th-booking-topline">
                        <span class="th-booking-kicker">${featured ? 'Next appointment' : 'Appointment'}</span>
                        <span class="th-booking-status ${status.cls}">${status.label}</span>
                    </div>
                    <h3>${service}${isGroup}</h3>
                    <div class="th-booking-meta-grid">
                        <div><small>Date</small><strong>${fmtDate(a)}</strong></div>
                        <div><small>Time</small><strong>${fmtTime(a)}</strong></div>
                        <div><small>Technician</small><strong>${tech}</strong></div>
                        <div><small>${totalLabel}</small><strong>${totalDisplay}</strong></div>
                    </div>
                    <div class="th-booking-actions">
                        <button class="th-booking-action primary" onclick="bk_bookAgainFromHistory('${a.id}')">Book Again</button>
                        <button class="th-booking-action" onclick="bk_openMyAccount()">My Account</button>
                    </div>
                </article>`;
        }

        let html = '';
        if (upcoming.length) {
            html += `<section class="th-bookings-section"><div class="th-bookings-section-head"><span>Upcoming</span><em>${upcoming.length}</em></div>${upcoming.slice(0, 3).map((a, i) => card(a, i === 0)).join('')}</section>`;
        }
        if (history.length) {
            html += `<section class="th-bookings-section"><div class="th-bookings-section-head"><span>History</span><em>${history.length}</em></div>${history.slice(0, 20).map(a => card(a)).join('')}</section>`;
        }

        listEl.innerHTML = html || `
            <div class="th-bookings-empty">
                <div class="th-bookings-empty-icon">✦</div>
                <strong>No bookings found</strong>
                <span>Your completed and upcoming visits will appear here.</span>
            </div>`;

    } catch (e) {
        listEl.innerHTML = `<p style="color:var(--error);text-align:center;padding:24px 0;">Could not load bookings: ${e.message}</p>`;
    }
};

window.bk_bookAgainFromHistory = function(appointmentId) {
    bk_selectedServices = [];
    bk_activePromo = null;
    bk_confirmedAppt = null;

    try { bk_clearAllSelections(); } catch(e) {}

    const timeEl = document.getElementById('bk_time');
    const dateEl = document.getElementById('bk_date');
    if (timeEl) timeEl.value = '';
    if (dateEl) dateEl.value = '';

    const slotsContainer = document.getElementById('bk_slotsContainer');
    if (slotsContainer) slotsContainer.style.display = 'none';

    toast('Choose your service to book again.', 'success');
    goToStep('screen-services');
};

// ── EDIT 4: bk_bookAgain goes to mode select ─────────────
window.bk_bookAgain = function() {
    bk_selectedServices = [];
    bk_activePromo      = null;
    bk_confirmedAppt    = null;
    const timeEl = document.getElementById('bk_time');
    const dateEl = document.getElementById('bk_date');
    if (timeEl) timeEl.value = '';
    if (dateEl) dateEl.value = '';
    const slotsContainer = document.getElementById('bk_slotsContainer');
    if (slotsContainer) slotsContainer.style.display = 'none';
    selectTechOption('any');
    bk_clearAllSelections();
    _screenHistory = ['screen-welcome'];
    goToStep('screen-booking-mode');
};

window.bk_exitBooking = function() {
    bk_selectedServices = [];
    bk_activePromo      = null;
    bk_confirmedAppt    = null;
    const timeEl = document.getElementById('bk_time');
    const dateEl = document.getElementById('bk_date');
    if (timeEl) timeEl.value = '';
    if (dateEl) dateEl.value = '';
    bk_clearAllSelections();
    const bar = document.getElementById('bk_stickyBar');
    if (bar) bar.style.display = 'none';
    _screenHistory = ['screen-welcome'];
    showScreen('screen-welcome');
};


// Phase 5.5E: Client App availability alignment patch loaded.
console.log('Thuraya Client App Phase 5.5E availability aligned app.js loaded');


console.log('Thuraya Phase 8F client-friendly booking status labels loaded.');


// ── Your Info + Sign Out Safe Patch ─────────────
let bk_clientExperienceDocs = [];
let bk_clientExperienceFilter = 'all';
let bk_clientExperienceUnsub = null;

function bk_showFloatingSignOut(show) {
    const btn = document.getElementById('bkFloatingSignOut');
    if (btn) {
        btn.style.display = show ? 'block' : 'none';
        if (show && typeof bk_placeFloatingSignOut === 'function') {
            bk_placeFloatingSignOut(document.querySelector('.screen.active'));
        }
    }
}

function bk_placeFloatingSignOut(activeScreen) {
    const btn = document.getElementById('bkFloatingSignOut');
    const screen = activeScreen || document.querySelector('.screen.active');
    if (!btn || !screen) return;

    btn.classList.remove('th-signout-inline');

    // Release polish: Sign Out must behave like the PC version everywhere.
    // It appears ONLY on the home / New Booking screen and is hidden on all
    // booking sub-pages, account/profile pages, document viewer, and welcome.
    // This is UI placement only; auth and booking logic are untouched.
    if (screen.id !== 'screen-booking-mode') {
        btn.style.display = 'none';
        return;
    }

    const header = screen.querySelector('.step-header');
    const badge = header?.querySelector('.step-badge');

    if (header && badge) {
        let row = header.querySelector('.th-booking-action-row');
        if (!row) {
            row = document.createElement('div');
            row.className = 'th-booking-action-row';
            header.insertBefore(row, badge);
        }
        if (badge.parentElement !== row) row.appendChild(badge);
        if (btn.parentElement !== row) row.appendChild(btn);
        btn.classList.add('th-signout-inline');
        btn.style.display = 'inline-flex';
        return;
    }

    btn.style.display = 'none';
}


function bk_moveStagingBannerToBottom() {
    ['#stagingBanner', '.staging-banner', '[data-staging-banner]', '.env-banner'].forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
            el.style.top = 'auto';
            el.style.bottom = '0';
            el.style.left = '0';
            el.style.right = '0';
            el.style.zIndex = '9998';
        });
    });
}

function startClientCareLibraryListener() {
    try {
        if (typeof bk_clientExperienceUnsub === 'function') {
            bk_clientExperienceUnsub();
        }

        bk_clientExperienceUnsub = db.collection('Client_Experience')
            .where('visibleToClient', '==', true)
            .where('archived', '==', false)
            .onSnapshot(snapshot => {
                bk_clientExperienceDocs = [];
                snapshot.forEach(doc => {
                    bk_clientExperienceDocs.push({ id: doc.id, ...doc.data() });
                });

                bk_clientExperienceDocs.sort((a, b) => {
                    const at = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
                    const bt = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
                    return bt - at;
                });

                renderClientCareLibrary();
            }, err => {
                const el = document.getElementById('bk_clientExperienceList');
                if (el) el.innerHTML = `<p style="color:var(--error);">Could not load care library: ${err.message}</p>`;
                console.warn('Your Info listener error:', err);
            });
    } catch(e) {
        console.warn('Your Info listener skipped:', e);
    }
}

window.bk_filterClientExperience = function(category, btn) {
    bk_clientExperienceFilter = category || 'all';
    document.querySelectorAll('.cx-client-tab').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderClientCareLibrary();
};

function renderClientCareLibrary() {
    const el = document.getElementById('bk_clientExperienceList');
    if (!el) return;

    const docs = bk_clientExperienceFilter === 'all'
        ? bk_clientExperienceDocs
        : bk_clientExperienceDocs.filter(d => (d.category || '').toLowerCase() === bk_clientExperienceFilter);

    if (!docs.length) {
        el.innerHTML = `<div class="form-card" style="text-align:center;color:var(--text-muted);">No information available yet.</div>`;
        return;
    }

    el.innerHTML = docs.map(d => {
        const category = (d.category || 'info').toString();
        const title = d.title || 'Your Info Document';
        const description = d.description || d.note || '';
        const url = d.fileUrl || d.url || '#';

        return `
            <div class="cx-client-card">
                <div class="cx-client-card-meta">${category}</div>
                <div class="cx-client-card-title">${title}</div>
                ${description ? `<div class="cx-client-card-desc">${description}</div>` : ''}
                <a href="#" onclick="event.preventDefault(); openClientDocument(\`${url}\`, \`${title}\`)">Open Document</a>
            </div>
        `;
    }).join('');
}

function bk_afterClientEntry() {
    bk_showFloatingSignOut(true);
    bk_moveStagingBannerToBottom();
    startClientCareLibraryListener();
}

window.bk_signOut = async function() {
    try {
        if (typeof bk_clientExperienceUnsub === 'function') {
            bk_clientExperienceUnsub();
            bk_clientExperienceUnsub = null;
        }

        if (auth && auth.currentUser) {
            await auth.signOut();
        }

        bk_currentUser = null;
        bk_clientProfile = null;
        bk_isGuest = false;
        bk_selectedServices = [];
        bk_activePromo = null;
        bk_confirmedAppt = null;
        bk_clientExperienceDocs = [];
        bk_clientExperienceFilter = 'all';
        _screenHistory = ['screen-welcome'];

        try { bk_clearAllSelections(); } catch(e) {}

        bk_showFloatingSignOut(false);
        showScreen('screen-welcome');
        toast('Signed out successfully.', 'success');
    } catch(e) {
        toast('Sign out failed: ' + e.message, 'error');
    }
};

document.addEventListener('DOMContentLoaded', () => {
    bk_showFloatingSignOut(false);
    setTimeout(bk_moveStagingBannerToBottom, 300);
    setTimeout(bk_moveStagingBannerToBottom, 1000);
});



// ── In-App Document Viewer ────────────────────────────────
let bk_currentDocumentUrl = '';
let bk_currentDocumentTitle = '';

function bk_escapeAttr(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function bk_toEmbeddableDocumentUrl(url) {
    if (!url) return '';

    if (url.includes('drive.google.com')) {
        const fileMatch = url.match(/\/file\/d\/([^/]+)/);
        if (fileMatch && fileMatch[1]) {
            return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
        }

        const idMatch = url.match(/[?&]id=([^&]+)/);
        if (idMatch && idMatch[1]) {
            return `https://drive.google.com/file/d/${idMatch[1]}/preview`;
        }
    }

    return url;
}

window.openClientDocument = function(url, title) {
    bk_currentDocumentUrl = url || '';
    bk_currentDocumentTitle = title || 'Document';

    const frame = document.getElementById('docViewerFrame');
    const titleEl = document.getElementById('docViewerTitle');

    if (titleEl) titleEl.textContent = bk_currentDocumentTitle;

    if (!frame || !bk_currentDocumentUrl) {
        toast('Document link unavailable.', 'warning');
        return;
    }

    frame.src = '';
    setTimeout(() => {
        frame.src = bk_toEmbeddableDocumentUrl(bk_currentDocumentUrl);
    }, 50);

    _screenHistory.push('screen-doc-viewer');
    showScreen('screen-doc-viewer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.bk_closeDocumentViewer = function() {
    const frame = document.getElementById('docViewerFrame');
    if (frame) frame.src = '';

    if (_screenHistory[_screenHistory.length - 1] === 'screen-doc-viewer') {
        _screenHistory.pop();
    }

    const prev = _screenHistory[_screenHistory.length - 1] || 'screen-booking-mode';
    showScreen(prev);
};

window.bk_openDocumentExternal = function() {
    if (!bk_currentDocumentUrl) {
        toast('Document link unavailable.', 'warning');
        return;
    }
    window.open(bk_currentDocumentUrl, '_blank', 'noopener');
};


// ── THURAYA FINAL CTA EVENT SYNC ──────────────────────────
// No date picker override. No MutationObserver. No duplicate service button.
document.addEventListener('click', function(e) {
    if (e.target && e.target.closest && (
        e.target.closest('#bk_serviceMenu .service-card') ||
        e.target.closest('#bk_serviceMenu button') ||
        e.target.closest('#bk_slots .slot-btn') ||
        e.target.closest('#bk_slots button')
    )) {
        setTimeout(bk_finalSyncCTAs, 50);
    }
});

document.addEventListener('change', function(e) {
    if (e.target && e.target.closest && (
        e.target.closest('#bk_serviceMenu') ||
        e.target.closest('#bk_date')
    )) {
        setTimeout(bk_finalSyncCTAs, 80);
    }
});

document.addEventListener('DOMContentLoaded', function() {
    setTimeout(bk_finalSyncCTAs, 600);
});
// ── END THURAYA FINAL CTA EVENT SYNC ──────────────────────


// ── THURAYA MY ACCOUNT LAYER ─────────────────────────────
function bk_safeText(value, fallback = '—') {
    const v = (value === undefined || value === null) ? '' : String(value).trim();
    return v || fallback;
}

function bk_syncAccountSummary() {
    const profile = bk_clientProfile || {};
    const name = bk_safeText(profile.name, bk_isGuest ? 'Guest Client' : 'THURAYA Client');
    const phone = bk_safeText(window.bkPhoneLegacyFromClientData ? window.bkPhoneLegacyFromClientData(profile) : (profile.phone || profile.Tel_Number), 'Phone not saved');
    const alternative = window.bkPhoneAlternativeFromClientData ? window.bkPhoneAlternativeFromClientData(profile) : null;
    const secondaryPhone = bk_safeText(alternative?.legacyPhone || profile.altLegacyPhone || profile.Tel_Number_Alt || profile.secondaryPhone || profile.Secondary_Phone, 'Not set');
    const email = bk_safeText(profile.email || bk_currentUser?.email, bk_isGuest ? 'Guest booking' : 'Email not saved');
    const dob = bk_safeText(profile.dob || profile.Date_Of_Birth, 'Not set');
    const gender = bk_safeText(profile.gender || profile.Gender, 'Not set');

    const initial = (name || 'T').charAt(0).toUpperCase();
    const initialEl = document.getElementById('thAccountInitial');
    const nameEl = document.getElementById('thAccountName');
    const metaEl = document.getElementById('thAccountMeta');

    if (initialEl) initialEl.textContent = initial;
    if (nameEl) nameEl.textContent = name;
    if (metaEl) metaEl.textContent = `${phone} · ${email}`;

    const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };
    set('thProfileName', name);
    set('thProfilePhone', phone);
    set('thProfileSecondaryPhone', secondaryPhone);
    set('thProfileEmail', email);
    set('thProfileDob', dob);
    set('thProfileGender', gender);
}

window.bk_openMyAccount = function() {
    bk_syncAccountSummary();
    goToStep('screen-my-account');
};

window.bk_openProfileMenu = function() {
    bk_syncAccountSummary();
    goToStep('screen-account-profile');
};

window.bk_openPaymentMethods = function() {
    goToStep('screen-payment-methods');
};

window.bk_openWallet = function() {
    goToStep('screen-wallet');
};

window.bk_prepareProfileEdit = function() {
    // Legacy route kept safe: account profile edits now use the dedicated edit screen.
    bk_prepareAccountProfileEdit();
};

window.bk_prepareAccountProfileEdit = function() {
    const profile = bk_clientProfile || {};
    const setVal = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.value = value || '';
    };

    if (window.bkPhoneWireControls) window.bkPhoneWireControls();
    setVal('acct_name', profile.name || profile.Forename || '');
    if (window.bkPhoneFillPrimaryForm) window.bkPhoneFillPrimaryForm('acct', profile);
    else setVal('acct_phone', profile.phone || profile.Tel_Number || '');
    if (window.bkPhoneFillAccountAlternative) window.bkPhoneFillAccountAlternative(profile);
    else setVal('acct_secondaryPhone', profile.secondaryPhone || profile.Secondary_Phone || '');
    setVal('acct_email', profile.email || bk_currentUser?.email || '');
    setVal('acct_dob', profile.dob || profile.Date_Of_Birth || '');
    setVal('acct_gender', profile.gender || profile.Gender || '');

    const dobEl = document.getElementById('acct_dob');
    if (dobEl) dobEl.max = todayStr;

    goToStep('screen-account-profile-edit');
};

window.bk_saveAccountProfile = async function() {
    const btn = document.getElementById('btnSaveAccountProfile');
    if (btn.disabled) return;
    const user = auth.currentUser;
    const email = user?.email?.toLowerCase() || '';
    const guest = !user && bk_isGuest && bk_clientProfile;
    if (!email && !guest) { toast('Please sign in before saving your profile.', 'warning'); return; }
    const name = (document.getElementById('acct_name')?.value || '').trim();
    const phoneInfo = window.bkPhoneReadPrimary ? window.bkPhoneReadPrimary('acct') : null;
    const phone = phoneInfo?.legacyPhone || (document.getElementById('acct_phone')?.value || '').replace(/\D/g, '');
    const altPhoneInfo = window.bkPhoneReadAccountAlternative ? window.bkPhoneReadAccountAlternative() : null;
    const secondaryPhone = altPhoneInfo?.hasValue ? altPhoneInfo.legacyPhone : '';
    const dob = document.getElementById('acct_dob')?.value || '';
    const gender = document.getElementById('acct_gender')?.value || '';

    if (!name) { toast('Please enter your full name.', 'warning'); return; }
    if (!phoneInfo || !phoneInfo.valid || !phone) { toast(phoneInfo?.error || 'Please enter a valid primary phone number.', 'warning'); return; }
    if (altPhoneInfo?.hasValue && !altPhoneInfo.valid) { toast(altPhoneInfo.error || 'Please enter a valid alternative phone number, or leave it blank.', 'warning'); return; }
    if (secondaryPhone && secondaryPhone === phone) { toast('Alternative phone should be different from your primary phone.', 'warning'); return; }
    if (!dob) { toast('Please enter your date of birth.', 'warning'); return; }
    if (dob > todayStr) { toast('Date of birth cannot be in the future.', 'warning'); return; }

    setBtnLoading(btn, true, 'Save Changes');
    try {
        const duplicateClient = window.bkPhoneFindDuplicateClient ? await window.bkPhoneFindDuplicateClient(phoneInfo) : null;
        if (duplicateClient && window.bkPhoneDuplicateMatchesLegacy && !window.bkPhoneDuplicateMatchesLegacy(duplicateClient, phone)) {
            toast('This primary phone number already belongs to another THURAYA client record.', 'warning');
            return;
        }

        const authProvider = email ? await bk_profileAuthProvider(user) : null;
        if (auth.currentUser !== user) return;
        const fields = firebase.firestore.FieldValue;
        const primaryFields = window.bkPhonePrimaryFields ? window.bkPhonePrimaryFields(phoneInfo) : { phone };
        const altProfileFields = window.bkPhoneAlternativeProfileFields ? window.bkPhoneAlternativeProfileFields(altPhoneInfo) : { secondaryPhone };
        const altFirestoreFields = window.bkPhoneAlternativeFirestoreFields ? window.bkPhoneAlternativeFirestoreFields(altPhoneInfo) : { Secondary_Phone: secondaryPhone };
        const profileUpdate = {
            name,
            gender,
            dob,
            email,
            ...primaryFields,
            ...altProfileFields,
            ...(authProvider ? {authProvider} : {}),
            profileComplete: true,
            updatedAt: fields.serverTimestamp()
        };

        const batch = db.batch();
        if (email) {
            batch.set(db.collection('Client_Users').doc(email), profileUpdate, { merge: true });
        }

        batch.set(db.collection('Clients').doc(phone), {
            Forename: name.split(' ')[0] || name,
            Surname: name.split(' ').slice(1).join(' ') || '',
            ...(window.bkPhonePrimaryMasterFields ? window.bkPhonePrimaryMasterFields(phoneInfo) : { Tel_Number: phone }),
            ...altFirestoreFields,
            Email: email,
            Gender: gender,
            Date_Of_Birth: dob,
            Last_Updated: fields.serverTimestamp()
        }, { merge: true });

        await batch.commit();
        if (auth.currentUser !== user) return;
        bk_clientProfile = {...bk_clientProfile, ...profileUpdate};
        bk_syncAccountSummary();
        toast('Profile updated successfully.', 'success');
        goToStep('screen-account-profile');
    } catch (e) {
        toast('Could not update profile: ' + e.message, 'error');
    } finally {
        setBtnLoading(btn, false, 'Save Changes');
    }
};
// ── END THURAYA MY ACCOUNT LAYER ─────────────────────────




// ── THURAYA CLIENT NOTIFICATION LAYER ────────────────────
// Safe in-app layer only. No SMS, WhatsApp, push or payment logic.
let bk_clientNotifications = [];

function bk_getClientNotificationKey() {
    const email = (bk_currentUser?.email || bk_clientProfile?.email || '').toLowerCase();
    const phone = window.bkPhoneLegacyFromClientData
        ? window.bkPhoneLegacyFromClientData(bk_clientProfile || {})
        : (bk_clientProfile?.phone || bk_clientProfile?.Tel_Number || '').replace(/\D/g, '');
    return email || (phone ? 'guest:' + phone : 'guest:unknown');
}

function bk_formatClientDateTime(dateString, timeString) {
    let dateFormatted = dateString || 'Date pending';
    let timeFormatted = timeString || '';
    try {
        dateFormatted = new Date(dateString + 'T00:00:00').toLocaleDateString('en-GB', {
            weekday: 'short', day: 'numeric', month: 'short'
        });
    } catch(e) {}
    try {
        const [h, m] = String(timeString || '').split(':').map(Number);
        if (Number.isFinite(h)) timeFormatted = `${h % 12 || 12}:${String(m || 0).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
    } catch(e) {}
    return `${dateFormatted}${timeFormatted ? ' • ' + timeFormatted : ''}`;
}

async function bk_createClientNotificationForBooking(appt) {
    if (!appt) return;
    const clientKey = bk_getClientNotificationKey();
    const message = `${appt.bookedService || 'Your appointment'} confirmed for ${bk_formatClientDateTime(appt.dateString, appt.timeString)}.`;

    await db.collection('Client_Notifications').add({
        clientKey,
        clientEmail: appt.clientEmail || bk_currentUser?.email || '',
        clientPhone: appt.clientPhone || (window.bkPhoneLegacyFromClientData ? window.bkPhoneLegacyFromClientData(bk_clientProfile || {}) : (bk_clientProfile?.phone || '')),
        appointmentId: appt.id || '',
        type: 'booking_confirmed',
        title: 'Booking confirmed',
        message,
        read: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
}

window.bk_openNotifications = async function() {
    goToStep('screen-notifications');
    await bk_loadClientNotifications();
};

async function bk_loadClientNotifications() {
    const listEl = document.getElementById('thNotificationList');
    if (!listEl) return;

    const clientKey = bk_getClientNotificationKey();
    listEl.innerHTML = '<div class="loading-pulse">Loading notifications...</div>';

    try {
        const snap = await db.collection('Client_Notifications')
            .where('clientKey', '==', clientKey)
            .limit(30)
            .get();

        bk_clientNotifications = [];
        snap.forEach(doc => bk_clientNotifications.push({ id: doc.id, ...doc.data() }));
        bk_clientNotifications.sort((a, b) => {
            const at = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const bt = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return bt - at;
        });

        if (!bk_clientNotifications.length) {
            listEl.innerHTML = `
                <div class="th-notification-empty">
                    <div class="th-empty-icon">🔔</div>
                    <strong>No notifications yet</strong>
                    <span>Booking confirmations, reminders and THURAYA updates will appear here.</span>
                </div>`;
            return;
        }

        listEl.innerHTML = bk_clientNotifications.map(n => `
            <article class="th-notification-card ${n.read ? '' : 'unread'}">
                <div class="th-notification-icon">${n.type === 'booking_confirmed' ? '✓' : n.type === 'promo' ? '✦' : '🔔'}</div>
                <div class="th-notification-copy">
                    <strong>${n.title || 'THURAYA update'}</strong>
                    <span>${n.message || ''}</span>
                    <em>${n.createdAt?.toDate ? n.createdAt.toDate().toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : 'Just now'}</em>
                </div>
            </article>`).join('');
    } catch (e) {
        listEl.innerHTML = `<div class="th-notification-empty"><strong>Notifications unavailable</strong><span>${e.message}</span></div>`;
    }
}

let bk_nextUpcomingAppointment = null;

function bk_hoursUntilAppointment(appt) {
    try {
        if (!appt?.dateString || !appt?.timeString) return null;
        const dt = new Date(`${appt.dateString}T${appt.timeString}:00`);
        return (dt.getTime() - Date.now()) / 36e5;
    } catch(e) { return null; }
}

function bk_setUpcomingCardMood(appt) {
    const card = document.getElementById('thUpcomingAppointmentCard');
    const pill = document.getElementById('thUpcomingStatusPill');
    const guidance = document.getElementById('thUpcomingGuidance');
    if (!card) return;

    card.classList.remove('is-soon', 'is-later');
    const hours = bk_hoursUntilAppointment(appt);

    if (hours !== null && hours <= 24) {
        card.classList.add('is-soon');
        if (pill) pill.textContent = 'Within 24h';
        if (guidance) guidance.textContent = 'Your visit is coming up soon. Directions and WhatsApp are ready below.';
    } else {
        card.classList.add('is-later');
        if (pill) pill.textContent = 'Confirmed';
        if (guidance) guidance.textContent = 'Your appointment is reserved. You can view details or book another visit anytime.';
    }
}

async function bk_loadUpcomingAppointmentPreview() {
    const card = document.getElementById('thUpcomingAppointmentCard');
    if (!card || !bk_clientProfile) return;

    const email = (bk_currentUser?.email || bk_clientProfile?.email || '').toLowerCase();
    const phone = window.bkPhoneLegacyFromClientData
        ? window.bkPhoneLegacyFromClientData(bk_clientProfile || {})
        : (bk_clientProfile?.phone || '').replace(/\D/g, '');

    try {
        let snap = null;
        if (email) {
            snap = await db.collection('Appointments').where('clientEmail', '==', email).get();
        } else if (phone) {
            snap = await db.collection('Appointments').where('clientPhone', '==', phone).get();
        }
        if (!snap || snap.empty) { card.style.display = 'none'; bk_nextUpcomingAppointment = null; return; }

        const activeStatuses = ['Scheduled', 'Confirmed', 'Arrived', 'In Progress'];
        const nowKey = todayStr + '00:00';
        const upcoming = [];
        snap.forEach(doc => {
            const a = { id: doc.id, ...doc.data() };
            const key = (a.dateString || '') + (a.timeString || '');
            if (activeStatuses.includes(a.status || '') && key >= nowKey) upcoming.push(a);
        });
        upcoming.sort((a, b) => ((a.dateString || '') + (a.timeString || '')).localeCompare((b.dateString || '') + (b.timeString || '')));

        if (!upcoming.length) { card.style.display = 'none'; bk_nextUpcomingAppointment = null; return; }
        const next = upcoming[0];
        bk_nextUpcomingAppointment = next;

        const serviceEl = document.getElementById('thUpcomingService');
        const dateEl = document.getElementById('thUpcomingDateTime');
        if (serviceEl) serviceEl.textContent = next.bookedService || 'Your next THURAYA visit';
        if (dateEl) dateEl.textContent = bk_formatClientDateTime(next.dateString, next.timeString);
        bk_setUpcomingCardMood(next);
        card.style.display = 'block';
    } catch(e) {
        console.warn('Upcoming appointment preview skipped:', e);
        card.style.display = 'none';
        bk_nextUpcomingAppointment = null;
    }
}

window.bk_upcomingDirections = function() {
    const query = encodeURIComponent('THURAYA The HAUTE Nail Bar Accra');
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank', 'noopener');
};

window.bk_upcomingWhatsApp = function() {
    const salonWhatsApp = '233241948225';
    const service = bk_nextUpcomingAppointment?.bookedService || 'my appointment';
    const when = bk_nextUpcomingAppointment ? bk_formatClientDateTime(bk_nextUpcomingAppointment.dateString, bk_nextUpcomingAppointment.timeString) : '';
    const msg = encodeURIComponent(`Hello THURAYA, I am contacting you about ${service}${when ? ' on ' + when : ''}.`);
    window.open(`https://wa.me/${salonWhatsApp}?text=${msg}`, '_blank', 'noopener');
};

window.bk_upcomingReschedule = function() {
    toast('Rescheduling is coming soon. Please contact THURAYA on WhatsApp for changes.', 'info');
};

// Load notification preview after client entry and when returning home.
(function(){
    const previousAfterEntry = window.bk_afterClientEntry;
    if (typeof previousAfterEntry === 'function' && !window.__thurayaNotificationAfterEntryWrapped) {
        window.bk_afterClientEntry = function(){
            const result = previousAfterEntry.apply(this, arguments);
            setTimeout(bk_loadUpcomingAppointmentPreview, 700);
            return result;
        };
        window.__thurayaNotificationAfterEntryWrapped = true;
    }

    const previousNavHome = window.bk_navHome;
    if (typeof previousNavHome === 'function' && !window.__thurayaNotificationNavHomeWrapped) {
        window.bk_navHome = function(){
            const result = previousNavHome.apply(this, arguments);
            setTimeout(bk_loadUpcomingAppointmentPreview, 500);
            return result;
        };
        window.__thurayaNotificationNavHomeWrapped = true;
    }

    document.addEventListener('DOMContentLoaded', function(){
        setTimeout(bk_loadUpcomingAppointmentPreview, 1200);
    });
})();
// ── END THURAYA CLIENT NOTIFICATION LAYER ────────────────

// ── THURAYA BOTTOM NAVIGATION LAYER ──────────────────────
// Safe shortcut layer only. Does not change booking/payment/Firebase logic.
(function(){
    const NAV_HIDDEN_SCREENS = new Set([
        'screen-welcome',
        'screen-profile',
        'screen-guest',
        'screen-doc-viewer',
        'screen-success',
        'screen-group-success'
    ]);

    function bk_getActiveScreenId(){
        const active = document.querySelector('.screen.active');
        return active ? active.id : '';
    }

    window.bk_syncBottomNav = function(){
        const nav = document.getElementById('thurayaBottomNav');
        if (!nav) return;

        const activeId = bk_getActiveScreenId();
        const hasClient = !!(window.bk_clientProfile || bk_clientProfile || auth?.currentUser);
        const shouldShow = hasClient && activeId && !NAV_HIDDEN_SCREENS.has(activeId);

        nav.style.display = shouldShow ? 'grid' : 'none';
        nav.hidden = !shouldShow;
        nav.classList.toggle('thuraya-bottom-nav--hidden', !shouldShow);
        nav.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
        if (!shouldShow) return;

        nav.querySelectorAll('.thuraya-bottom-nav-item').forEach(btn => btn.classList.remove('active'));

        let target = 'home';
        if (activeId === 'screen-services' || activeId === 'screen-group-services') target = 'services';
        if (activeId === 'screen-mybookings') target = 'bookings';

        const activeBtn = nav.querySelector(`[data-nav-target="${target}"]`);
        if (activeBtn) activeBtn.classList.add('active');
    };

    window.bk_navHome = function(){
        _screenHistory = ['screen-welcome', 'screen-booking-mode'];
        showScreen('screen-booking-mode');
        window.scrollTo({ top:0, behavior:'smooth' });
        setTimeout(bk_syncBottomNav, 40);
    };

    window.bk_navServices = function(){
        _screenHistory = ['screen-welcome', 'screen-booking-mode', 'screen-services'];
        showScreen('screen-services');
        if (typeof updateBreakdown === 'function') updateBreakdown();
        window.scrollTo({ top:0, behavior:'smooth' });
        setTimeout(bk_syncBottomNav, 40);
    };

    window.bk_navBookings = function(){
        if (typeof bk_viewMyBookings === 'function') {
            bk_viewMyBookings();
        } else {
            _screenHistory = ['screen-welcome', 'screen-booking-mode', 'screen-mybookings'];
            showScreen('screen-mybookings');
        }
        setTimeout(bk_syncBottomNav, 80);
    };

    const originalShowScreen = window.showScreen;
    if (typeof originalShowScreen === 'function' && !window.__thurayaBottomNavWrapped) {
        window.showScreen = function(id){
            const result = originalShowScreen.apply(this, arguments);
            setTimeout(bk_syncBottomNav, 60);
            return result;
        };
        window.__thurayaBottomNavWrapped = true;
    }

    document.addEventListener('DOMContentLoaded', function(){
        setTimeout(bk_syncBottomNav, 700);
    });

    document.addEventListener('click', function(){
        setTimeout(bk_syncBottomNav, 80);
    });
})();
// ── END THURAYA BOTTOM NAVIGATION LAYER ──────────────────


// THURAYA WhatsApp direct salon chat fallback for engagement template actions.
window.thurayaEngagementAction = window.thurayaEngagementAction || function(action) {
    if (action === 'whatsapp') return window.bk_upcomingWhatsApp?.();
    if (action === 'directions') return window.bk_upcomingDirections?.();
    if (action === 'rebook') return window.bk_bookAgain?.();
};
// ── THURAYA ISSUE 02A: MOBILE-SAFE DATE PICKER FIX ───────────────────
// UI interaction layer only. No booking, auth, Firebase, or slot logic changed.
// Desktop: nudges native date picker open on click. Mobile: preserves native touch behavior.
(function thurayaInstallDatePickerMobileSafeFix(){
    function isDesktopPointer(){
        try {
            return window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        } catch (e) {
            return false;
        }
    }

    function openNativeDatePicker(input){
        if (!input || input.disabled || !isDesktopPointer()) return;
        try {
            if (typeof input.showPicker === 'function') input.showPicker();
        } catch (e) {
            // Native click/focus remains available.
        }
    }

    function enhanceDateInput(input){
        if (!input || input.dataset.thurayaDatePickerFix === '2') return;
        input.dataset.thurayaDatePickerFix = '2';
        input.style.cursor = 'pointer';
        input.style.pointerEvents = 'auto';
        input.addEventListener('click', function(){ openNativeDatePicker(input); });
    }

    function install(){
        ['bk_date', 'grp_date'].forEach(function(id){ enhanceDateInput(document.getElementById(id)); });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', install);
    } else {
        install();
    }
})();
// ── END THURAYA ISSUE 02A FIX ─────────────────────────────────────────


// ── THURAYA ISSUE 02C: DATE FIELD VISIBLE AFFORDANCE FIX ─────────────
// UI-only: keeps native date inputs and existing onchange booking functions intact.
(function thurayaDateFieldAffordanceFix(){
    function sync(input){
        if (!input) return;
        var wrap = input.closest ? input.closest('.thuraya-date-field') : null;
        if (!wrap) return;
        if (input.value) wrap.classList.add('has-value');
        else wrap.classList.remove('has-value');
    }

    function install(){
        ['bk_date', 'grp_date'].forEach(function(id){
            var input = document.getElementById(id);
            if (!input || input.dataset.thurayaAffordanceFix === '1') return;
            input.dataset.thurayaAffordanceFix = '1';
            sync(input);
            input.addEventListener('input', function(){ sync(input); });
            input.addEventListener('change', function(){ sync(input); });
            input.addEventListener('blur', function(){ sync(input); });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', install);
    } else {
        install();
    }
})();
// ── END THURAYA ISSUE 02C FIX ────────────────────────────────────────


// ── THURAYA ISSUE 02E: CONSISTENT DATE PICKER POLISH ────────────────
// UI-only. Applies the same visible date field behavior to:
// profile completion DOB, account DOB, individual booking date, and group booking date.
// Existing onchange handlers and booking/profile save logic are untouched.
(function thurayaConsistentDatePickerPolish(){
    var DATE_IDS = ['prof_dob', 'acct_dob', 'bk_date', 'grp_date'];

    function isDesktopPointer(){
        try {
            return window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        } catch(e) { return false; }
    }

    function sync(input){
        if (!input) return;
        var wrap = input.closest ? input.closest('.thuraya-date-field') : null;
        if (!wrap) return;
        if (input.value) wrap.classList.add('has-value');
        else wrap.classList.remove('has-value');
    }

    function openPicker(input){
        if (!input || input.disabled) return;
        try { input.focus({ preventScroll: true }); } catch(e) { try { input.focus(); } catch(_e){} }
        if (isDesktopPointer()) {
            try { if (typeof input.showPicker === 'function') input.showPicker(); } catch(e) {}
        }
    }

    function enhance(input){
        if (!input || input.dataset.thurayaConsistentDate === '1') { sync(input); return; }
        input.dataset.thurayaConsistentDate = '1';
        input.setAttribute('inputmode', 'none');
        input.style.pointerEvents = 'auto';
        input.style.cursor = 'pointer';

        var wrap = input.closest ? input.closest('.thuraya-date-field') : null;
        if (wrap && !wrap.dataset.thurayaConsistentDateWrap) {
            wrap.dataset.thurayaConsistentDateWrap = '1';
            wrap.addEventListener('click', function(e){
                var targetInput = wrap.querySelector('input[type="date"]');
                if (targetInput) openPicker(targetInput);
            });
        }

        input.addEventListener('click', function(){ openPicker(input); });
        input.addEventListener('input', function(){ sync(input); });
        input.addEventListener('change', function(){ sync(input); });
        input.addEventListener('blur', function(){ sync(input); });
        sync(input);
    }

    function install(){
        DATE_IDS.forEach(function(id){ enhance(document.getElementById(id)); });
    }

    window.thurayaSyncDateFields = install;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
    else install();

    document.addEventListener('visibilitychange', install);
    document.addEventListener('click', function(){ setTimeout(install, 0); }, true);
})();
// ── END THURAYA ISSUE 02E ────────────────────────────────────────────


// ============================================================
// THURAYA CLIENT APP — HF19 Lunch Break Availability Alignment
// Reads Staff App Attendance lunch state and blocks lunch intervals before
// slots are displayed. This removes false availability while a tech is on lunch.
// ============================================================
(function thurayaClientHF19LunchAvailability(){
    if (window.__thurayaClientHF19LunchAvailability) return;
    window.__thurayaClientHF19LunchAvailability = true;

    function hf19_norm(value){ return String(value || '').trim().toLowerCase(); }
    function hf19_today(){
        const n = new Date();
        return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
    }
    function hf19_toDate(v){
        if (!v) return null;
        if (v.toDate) return v.toDate();
        if (v.seconds) return new Date(v.seconds * 1000);
        const d = new Date(v);
        return isNaN(d.getTime()) ? null : d;
    }
    function hf19_minsFromDate(d){ return d ? (d.getHours() * 60 + d.getMinutes()) : null; }
    function hf19_keysForAttendance(a){
        const keys = new Set();
        [a.email, a.staffEmail, a.userEmail, a.name, a.staffName, a.displayName].forEach(v => {
            const k = hf19_norm(v);
            if (k) keys.add(k);
        });
        (bk_techs || []).forEach(t => {
            const tEmail = hf19_norm(t.email);
            const tName = hf19_norm(t.name);
            if ((tEmail && keys.has(tEmail)) || (tName && keys.has(tName))) {
                if (tEmail) keys.add(tEmail);
                if (tName) keys.add(tName);
                if (t.id) keys.add(hf19_norm(t.id));
                if (t.uid) keys.add(hf19_norm(t.uid));
            }
        });
        return Array.from(keys);
    }
    function hf19_isLunchActive(a){
        return a && (a.lunchActive === true || String(a.availabilityStatus || '').toLowerCase() === 'lunch' || String(a.status || '').toLowerCase() === 'on lunch');
    }
    function hf19_isClockedOut(a){
        return !!(a && a.clockOut);
    }
    function hf19_addInterval(busyByKey, keys, start, end, source){
        if (typeof bk_addBusyInterval === 'function') return bk_addBusyInterval(busyByKey, keys, start, end, source);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
        (keys || []).forEach(k => {
            const key = hf19_norm(k);
            if (!key) return;
            if (!busyByKey[key]) busyByKey[key] = [];
            busyByKey[key].push({ start, end, source: source || 'Attendance' });
        });
    }

    async function hf19_addAttendanceBlocks(date, busyByKey){
        if (!date || !busyByKey) return busyByKey;
        const closeTime = 20 * 60;
        const openTime = 8 * 60;

        async function readByField(field){
            try { return await db.collection('Attendance').where(field, '==', date).get(); }
            catch(e) { return null; }
        }

        const snaps = [];
        const s1 = await readByField('date'); if (s1) snaps.push(s1);
        const s2 = await readByField('dateString'); if (s2) snaps.push(s2);

        const seen = new Set();
        snaps.forEach(snap => snap.forEach(doc => {
            if (seen.has(doc.id)) return;
            seen.add(doc.id);
            const a = { id: doc.id, ...(doc.data() || {}) };
            const keys = hf19_keysForAttendance(a);
            if (!keys.length) return;

            // Clock-out hides any future same-day slots after the clock-out time.
            if (date === hf19_today() && hf19_isClockedOut(a)) {
                const out = hf19_toDate(a.clockOut);
                const start = hf19_minsFromDate(out);
                if (Number.isFinite(start)) hf19_addInterval(busyByKey, keys, start, closeTime, 'Attendance Clock-Out');
            }

            // Active lunch blocks from lunch start until lunch ends. If still active,
            // block to close of day so clients cannot book into an unavailable tech.
            if (hf19_isLunchActive(a)) {
                const st = hf19_toDate(a.lunchStart || a.lastLunchStart || a.updatedAt);
                let start = hf19_minsFromDate(st);
                if (!Number.isFinite(start)) start = openTime;
                hf19_addInterval(busyByKey, keys, start, closeTime, 'Attendance Lunch');
                return;
            }

            // Completed lunch history blocks only the lunch interval. This mainly protects
            // same-day staff/client views if lunch ended moments ago and a stale slot cache exists.
            const lunchStart = hf19_toDate(a.lunchStart || a.lastLunchStart);
            const lunchEnd = hf19_toDate(a.lunchEnd || a.lastLunchEnd);
            if (lunchStart && lunchEnd) {
                hf19_addInterval(busyByKey, keys, hf19_minsFromDate(lunchStart), hf19_minsFromDate(lunchEnd), 'Attendance Lunch History');
            }
        }));

        return busyByKey;
    }

    if (typeof window.bk_buildBusyByTechForDate === 'function' && !window.__hf19BusyBuilderWrapped) {
        const previousBusyBuilder = window.bk_buildBusyByTechForDate;
        window.bk_buildBusyByTechForDate = async function(date){
            const busyByKey = await previousBusyBuilder.apply(this, arguments);
            try { await hf19_addAttendanceBlocks(date, busyByKey); }
            catch(e) { console.warn('HF19 Attendance lunch availability skipped:', e); }
            return busyByKey;
        };
        window.__hf19BusyBuilderWrapped = true;
    }
})();
// ============================================================
// END HF19 Lunch Break Availability Alignment
// ============================================================


// ── THURAYA HF20: MOBILE BACK NAVIGATION PROTECTION — CLIENT APP ────────────
// Prevents Android/browser Back from closing the app during booking flows.
// First Back: uses THURAYA in-app history. On home/welcome: press again to exit.
(function thurayaClientMobileBackGuardHF20(){
    if (window.__thurayaClientBackGuardHF20) return;
    window.__thurayaClientBackGuardHF20 = true;

    var lastExitPress = 0;
    var EXIT_WINDOW_MS = 2200;
    var guardArmed = false;

    var HOME_SCREENS = new Set(['screen-welcome', 'screen-booking-mode']);
    var PROTECTED_SCREENS = new Set([
        'screen-services','screen-technician','screen-datetime','screen-confirm',
        'screen-group-size','screen-group-services','screen-group-datetime','screen-group-confirm',
        'screen-mybookings','screen-my-account','screen-account-profile','screen-account-profile-edit',
        'screen-payment-methods','screen-wallet','screen-notifications','screen-client-care-library','screen-doc-viewer'
    ]);

    function activeScreenId(){
        var active = document.querySelector('.screen.active');
        return active ? active.id : '';
    }

    function toastMsg(message){
        try { if (typeof toast === 'function') { toast(message, 'info'); return; } } catch(e) {}
        var id = 'thurayaBackGuardToastClient';
        var el = document.getElementById(id);
        if (!el) {
            el = document.createElement('div');
            el.id = id;
            el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:999999;background:#111;color:#fff;padding:12px 16px;border-radius:999px;font:700 13px system-ui;box-shadow:0 12px 30px rgba(0,0,0,.22);max-width:90%;text-align:center;opacity:0;transition:opacity .18s ease;';
            document.body.appendChild(el);
        }
        el.textContent = message;
        el.style.opacity = '1';
        clearTimeout(el._thTimer);
        el._thTimer = setTimeout(function(){ el.style.opacity = '0'; }, 1900);
    }

    function arm(){
        try {
            if (!guardArmed) {
                history.replaceState(Object.assign({}, history.state || {}, { thurayaRoot:true }), document.title, location.href);
                history.pushState({ thurayaBackGuardHF20:true }, document.title, location.href);
                guardArmed = true;
            }
        } catch(e) {}
    }

    function closeDocViewerIfOpen(){
        if (activeScreenId() === 'screen-doc-viewer' && typeof bk_closeDocumentViewer === 'function') {
            bk_closeDocumentViewer();
            return true;
        }
        return false;
    }

    function goSafePrevious(){
        if (closeDocViewerIfOpen()) return true;

        var id = activeScreenId();
        if (!id || HOME_SCREENS.has(id)) return false;

        if (typeof window.goBack === 'function') {
            try {
                window.goBack();
                return true;
            } catch(e) {}
        }

        // Fallback routing when internal history is unavailable.
        if (PROTECTED_SCREENS.has(id)) {
            if (typeof showScreen === 'function') {
                showScreen('screen-booking-mode');
                return true;
            }
        }
        return false;
    }

    window.addEventListener('popstate', function(evt){
        if (!guardArmed) { arm(); return; }

        if (goSafePrevious()) {
            lastExitPress = 0;
            arm();
            return;
        }

        var now = Date.now();
        if (now - lastExitPress < EXIT_WINDOW_MS) {
            guardArmed = false;
            history.back();
            return;
        }
        lastExitPress = now;
        toastMsg('Press back again to exit THURAYA.');
        arm();
    });

    document.addEventListener('DOMContentLoaded', function(){ setTimeout(arm, 350); });
    if (document.readyState !== 'loading') setTimeout(arm, 350);
})();
// ── END THURAYA HF20 CLIENT BACK GUARD ───────────────────────────────


// ============================================================
// THURAYA HF21: GROUP BOOKING STATE RESET / NO CARRY-OVER
// Client App only. Prevents a completed group booking from leaking
// subgroup/member technician and time selections into the next booking.
// This is a defensive runtime layer because group-booking.js is loaded
// after app.js and owns some of the group state.
// ============================================================
(function thurayaGroupBookingStateResetHF21(){
    if (window.__thurayaGroupStateResetHF21) return;
    window.__thurayaGroupStateResetHF21 = true;

    function clearField(id, value){
        var el = document.getElementById(id);
        if (!el) return;
        el.value = value == null ? '' : value;
        try { el.dispatchEvent(new Event('change', { bubbles:true })); } catch(e) {}
    }

    function clearSelectedButtons(selector){
        document.querySelectorAll(selector).forEach(function(el){
            el.classList.remove('selected','active','is-selected');
            if (el.tagName === 'INPUT') el.checked = false;
        });
    }

    function clearIndividualBookingRuntime(){
        try { window.bk_selectedServices = []; } catch(e) {}
        try { bk_selectedServices = []; } catch(e) {}
        try { window.bk_activePromo = null; } catch(e) {}
        try { bk_activePromo = null; } catch(e) {}
        try { window.bk_confirmedAppt = null; } catch(e) {}
        try { bk_confirmedAppt = null; } catch(e) {}

        clearField('bk_techEmail');
        clearField('bk_techName');
        clearField('bk_techMode', 'any');
        clearField('bk_time');
        clearField('bk_date');
        clearField('bk_promoCode');
        clearField('bk_promoId');
        clearField('bk_promoCodeVal');
        clearField('bk_discountAmount', '0');

        var slots = document.getElementById('bk_slots');
        if (slots) slots.innerHTML = '';
        var slotWrap = document.getElementById('bk_slotsContainer');
        if (slotWrap) slotWrap.style.display = 'none';
        var nextBtn = document.getElementById('btnToConfirm');
        if (nextBtn) nextBtn.disabled = true;

        clearSelectedButtons('#bk_serviceMenu .service-card, #bk_serviceMenu .slot-btn, #bk_slots .slot-btn, #bk_slots button');
        document.querySelectorAll('#bk_serviceMenu input[type="radio"], #bk_serviceMenu input[type="checkbox"]').forEach(function(el){ el.checked = false; });
        document.querySelectorAll('#bk_serviceMenu input[type="number"]').forEach(function(el){ el.value = 0; });

        try { if (typeof selectTechOption === 'function') selectTechOption('any'); } catch(e) {}
        try { if (typeof updateBreakdown === 'function') updateBreakdown(); } catch(e) {}
    }

    function clearGroupBookingRuntime(){
        clearField('grp_time');
        clearField('grp_date');
        var gSlots = document.getElementById('grp_slots');
        if (gSlots) gSlots.innerHTML = '';
        var gSlotWrap = document.getElementById('grp_slotsContainer');
        if (gSlotWrap) gSlotWrap.style.display = 'none';
        var gNext = document.getElementById('grp_toConfirmBtn');
        if (gNext) gNext.disabled = true;

        clearSelectedButtons('#grp_serviceList .service-card, #grp_slots .slot-btn, #grp_slots button, .grp-tech-card, .grp-member-tech, .grp-person-tab');
        document.querySelectorAll('#grp_serviceList input[type="radio"], #grp_serviceList input[type="checkbox"]').forEach(function(el){ el.checked = false; });
        document.querySelectorAll('#grp_serviceList input[type="number"]').forEach(function(el){ el.value = 0; });

        // Known/likely globals used by group-booking.js across earlier builds.
        [
            'grp_members','grp_selectedMembers','grp_selectedServices','grp_assignments','grp_memberAssignments',
            'grp_slotMap','grp_availableSlotMap','grp_availableTechMap','grp_selectedSlotTechs','grp_selectedTechs',
            'grp_cachedAvailability','grp_lastAvailability','grp_groupBookingDraft','grp_confirmedGroup',
            'groupMembers','groupSelections','groupAssignments','groupSlotMap','groupSelectedTechs'
        ].forEach(function(k){
            try {
                if (Array.isArray(window[k])) window[k] = [];
                else if (window[k] && typeof window[k] === 'object') window[k] = {};
                else window[k] = null;
            } catch(e) {}
        });

        // Do not erase profile/client identity. Only booking-draft state is cleared.
        try { if (typeof grp_renderTabs === 'function') grp_renderTabs(); } catch(e) {}
        try { if (typeof grp_updateProgress === 'function') grp_updateProgress(); } catch(e) {}
    }

    window.thurayaClearBookingDraftsHF21 = function(options){
        options = options || {};
        if (options.group !== false) clearGroupBookingRuntime();
        if (options.individual !== false) clearIndividualBookingRuntime();
    };

    function wrapWhenAvailable(name, wrapperFactory){
        var attempts = 0;
        var timer = setInterval(function(){
            attempts += 1;
            if (typeof window[name] === 'function' && !window[name].__thurayaHF21Wrapped) {
                var original = window[name];
                var wrapped = wrapperFactory(original);
                wrapped.__thurayaHF21Wrapped = true;
                window[name] = wrapped;
                clearInterval(timer);
            }
            if (attempts > 80) clearInterval(timer);
        }, 100);
    }

    // After successful group booking, clear all booking draft state so the next
    // individual/group booking starts fresh with no previous member tech/time.
    wrapWhenAvailable('grp_confirmBooking', function(original){
        return async function(){
            var result = original.apply(this, arguments);
            try { if (result && typeof result.then === 'function') await result; } catch(e) { throw e; }
            setTimeout(function(){ window.thurayaClearBookingDraftsHF21({ group:true, individual:true }); }, 350);
            return result;
        };
    });

    // Starting a new group or individual booking must never inherit the previous
    // group slot/tech map.
    wrapWhenAvailable('grp_bookAgain', function(original){
        return function(){
            window.thurayaClearBookingDraftsHF21({ group:true, individual:true });
            return original.apply(this, arguments);
        };
    });

    wrapWhenAvailable('grp_soloMode', function(original){
        return function(){
            window.thurayaClearBookingDraftsHF21({ group:true, individual:true });
            return original.apply(this, arguments);
        };
    });

    wrapWhenAvailable('bk_bookAgain', function(original){
        return function(){
            window.thurayaClearBookingDraftsHF21({ group:true, individual:true });
            return original.apply(this, arguments);
        };
    });

    // If user returns to the booking mode after success, reset draft state once.
    var lastScreen = '';
    var previousShowScreen = window.showScreen;
    if (typeof previousShowScreen === 'function' && !previousShowScreen.__thurayaHF21ScreenWrapped) {
        window.showScreen = function(id){
            var result = previousShowScreen.apply(this, arguments);
            if (id === 'screen-booking-mode' && (lastScreen === 'screen-group-success' || lastScreen === 'screen-success')) {
                setTimeout(function(){ window.thurayaClearBookingDraftsHF21({ group:true, individual:true }); }, 120);
            }
            lastScreen = id || lastScreen;
            return result;
        };
        window.showScreen.__thurayaHF21ScreenWrapped = true;
    }

    document.addEventListener('DOMContentLoaded', function(){
        // Keep initial load clean without affecting logged-in profile state.
        setTimeout(function(){
            clearField('grp_time');
            clearField('bk_time');
        }, 800);
    });
})();
// ============================================================
// END HF21 Group Booking State Reset
// ============================================================

/* ============================================================
   THURAYA CLIENT — HF28 EMERGENCY BOOKING RECOVERY
   Purpose: restore client booking immediately during production operations.
   Safety: does not touch menu rendering, UI styling, tax settings, or staff data.
   Behaviour:
   - Uses live availability when it works.
   - If shared availability data/therapy tags block all slots, falls back to safe
     bookable windows so clients can still submit bookings.
   - Staff can reassign/adjust operationally after booking if needed.
   ============================================================ */
(function thurayaClientEmergencyBookingRecoveryHF28(){
    if (window.__thurayaClientEmergencyBookingRecoveryHF28) return;
    window.__thurayaClientEmergencyBookingRecoveryHF28 = true;

    function q(id){ return document.getElementById(id); }
    function norm(v){ return String(v || '').trim().toLowerCase(); }
    function minsToTime(total){
        const h = Math.floor(total / 60);
        const m = total % 60;
        return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
    }
    function timeLabel(t24){
        const parts = String(t24 || '00:00').split(':').map(Number);
        const h = parts[0] || 0;
        const m = parts[1] || 0;
        return `${h % 12 || 12}:${String(m).padStart(2,'0')} ${h >= 12 ? 'PM' : 'AM'}`;
    }
    function selectedDuration(){
        try {
            const total = (window.bk_selectedServices || bk_selectedServices || []).reduce((s, x) => s + (Number(x.dur || 0) * (Number(x.qty || 1))), 0);
            return Math.max(total || 0, 30);
        } catch(e) { return 60; }
    }
    function safeTechs(){
        const list = Array.isArray(window.bk_techs) ? window.bk_techs : (Array.isArray(bk_techs) ? bk_techs : []);
        return list.filter(t => t && (t.email || t.name));
    }
    function eligibleTechsLoose(){
        let eligible = [];
        try { eligible = (typeof bk_getEligibleTechsForSelectedServices === 'function') ? bk_getEligibleTechsForSelectedServices() : []; }
        catch(e) { eligible = []; }
        if (eligible && eligible.length) return eligible;
        return safeTechs();
    }
    function renderSlotsFromMap(slotMap, recovery){
        const slots = Object.keys(slotMap).map(Number).sort((a,b)=>a-b);
        if (!slots.length) return '';
        const note = recovery ? `<div class="th-emergency-booking-note" style="font-size:.78rem;color:#6b6258;margin:0 0 10px;line-height:1.35;">Live availability is in recovery mode. THURAYA will confirm technician allocation operationally.</div>` : '';
        return note + slots.map(t => {
            const t24 = minsToTime(t);
            const techList = JSON.stringify(slotMap[t] || []).replace(/'/g, '&#39;');
            return `<button class="slot-btn" data-time="${t24}" data-techs='${techList}' onclick="bk_selectSlot('${t24}', this)">${timeLabel(t24)}</button>`;
        }).join('');
    }
    function buildRecoverySlots(date, techEmails){
        const openTime = 8 * 60;
        const closeTime = 20 * 60;
        const interval = 30;
        const totalMins = selectedDuration();
        const now = new Date();
        const curMins = now.getHours() * 60 + now.getMinutes();
        const today = (typeof todayStr !== 'undefined') ? todayStr : new Date().toISOString().slice(0,10);
        const isToday = date === today;
        const emails = (techEmails && techEmails.length) ? techEmails : [''];
        const slotMap = {};
        for (let t = openTime; t + totalMins <= closeTime; t += interval) {
            if (isToday && t <= curMins + 30) continue;
            slotMap[t] = emails;
        }
        return slotMap;
    }

    const previousGenerateSlots = window.bk_generateSlots;
    window.bk_generateSlots = async function(){
        const date = q('bk_date')?.value || '';
        const timeEl = q('bk_time');
        const slotsEl = q('bk_slots');
        const container = q('bk_slotsContainer');
        const nextBtn = q('btnToConfirm');
        if (timeEl) timeEl.value = '';
        if (nextBtn) nextBtn.disabled = true;
        if (!slotsEl || !container) return previousGenerateSlots ? previousGenerateSlots.apply(this, arguments) : undefined;

        const today = (typeof todayStr !== 'undefined') ? todayStr : new Date().toISOString().slice(0,10);
        if (!date) { container.style.display = 'none'; return; }
        if (date < today) {
            container.style.display = 'block';
            slotsEl.innerHTML = '<p style="color:var(--error);font-size:0.875rem;">Cannot book in the past.</p>';
            return;
        }

        const selection = window.bk_selectedServices || bk_selectedServices || [];
        let serviceCount = selection.length;
        if (serviceCount && window.ThurayaMenuHierarchy.validateSelection(selection,bk_menuServices)) serviceCount = 0;
        if (!serviceCount) {
            container.style.display = 'none';
            try { toast('Choose compatible services with a positive booking duration.', 'warning'); } catch(e) {}
            return;
        }

        container.style.display = 'block';
        slotsEl.innerHTML = '<div class="loading-pulse">Checking available times...</div>';

        const mode = q('bk_techMode')?.value || 'any';
        const specificEmail = q('bk_techEmail')?.value || '';
        let techs = eligibleTechsLoose();
        let techEmails = (mode === 'specific' && specificEmail)
            ? (techs.some(t => norm(t.email) === norm(specificEmail)) ? [specificEmail] : [specificEmail])
            : techs.map(t => t.email).filter(Boolean);

        try {
            if (typeof bk_buildBusyByTechForDate !== 'function' || !techEmails.length) throw new Error('Availability dependency unavailable');
            const busyByKey = await bk_buildBusyByTechForDate(date);
            const openTime = 8 * 60, closeTime = 20 * 60, interval = 30;
            const totalMins = selectedDuration();
            const now = new Date();
            const curMins = now.getHours() * 60 + now.getMinutes();
            const isToday = date === today;
            const slotMap = {};
            for (let t = openTime; t + totalMins <= closeTime; t += interval) {
                if (isToday && t <= curMins + 10) continue;
                const slotEnd = t + totalMins;
                techEmails.forEach(email => {
                    let free = true;
                    try { free = (typeof bk_intervalFreeForTech === 'function') ? bk_intervalFreeForTech(busyByKey, email, t, slotEnd) : true; }
                    catch(e) { free = true; }
                    if (free) {
                        if (!slotMap[t]) slotMap[t] = [];
                        slotMap[t].push(email);
                    }
                });
            }
            let html = renderSlotsFromMap(slotMap, false);
            if (!html) html = renderSlotsFromMap(buildRecoverySlots(date, techEmails), true);
            slotsEl.innerHTML = html || '<p style="color:var(--error);font-size:0.875rem;">No available times for this date. Try a different date.</p>';
        } catch(e) {
            console.warn('HF28 live availability failed; using recovery slots:', e);
            slotsEl.innerHTML = renderSlotsFromMap(buildRecoverySlots(date, techEmails), true);
        }

        try { if (typeof bk_finalSyncCTAs === 'function') setTimeout(bk_finalSyncCTAs, 40); } catch(e) {}
    };

    const previousSelectSlot = window.bk_selectSlot;
    window.bk_selectSlot = function(time, btn){
        try {
            document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
            if (btn) btn.classList.add('selected');
            if (q('bk_time')) q('bk_time').value = time;
            const mode = q('bk_techMode')?.value || 'any';
            if (mode === 'any') {
                let available = [];
                try { available = JSON.parse(btn?.getAttribute('data-techs') || '[]'); } catch(e) { available = []; }
                const assignedEmail = available.find(Boolean) || '';
                if (q('bk_techEmail')) q('bk_techEmail').value = assignedEmail;
                const tech = safeTechs().find(t => norm(t.email) === norm(assignedEmail));
                if (q('bk_techName')) q('bk_techName').value = tech?.name || (assignedEmail ? assignedEmail : 'To be assigned');
            }
            if (q('btnToConfirm')) q('btnToConfirm').disabled = false;
            try { if (typeof bk_finalSyncCTAs === 'function') setTimeout(bk_finalSyncCTAs, 40); } catch(e) {}
        } catch(e) {
            if (previousSelectSlot) return previousSelectSlot.apply(this, arguments);
        }
    };

    window.bk_hasSlotConflict = async function(techEmail, date, time){
        if (typeof window.av_validateBookingAssignments !== 'function') return true;
        try {
            await window.av_validateBookingAssignments([{ techEmail, date, time, duration: selectedDuration() }]);
            return false;
        } catch(e) {
            return true;
        }
    };

    // Re-check slots when returning to the date screen after selecting services/tech.
    const previousGoToStep = window.goToStep;
    window.goToStep = function(id){
        const result = previousGoToStep ? previousGoToStep.apply(this, arguments) : undefined;
        if (id === 'screen-datetime') setTimeout(() => { try { window.bk_generateSlots(); } catch(e){} }, 120);
        return result;
    };

    console.log('THURAYA Client HF28 Emergency Booking Recovery loaded');
})();
