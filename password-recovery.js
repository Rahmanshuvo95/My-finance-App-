export function recoveryLocation(value){
 const url=new URL(value, 'https://ift.example');
 const hash=new URLSearchParams(url.hash.slice(1));
 return {recovery:hash.get('type')==='recovery',error:hash.has('error')||hash.has('error_code')};
}
export function passwordValidation(password,confirmation){
 if(password.length<8)return 'Use at least 8 characters for your new password.';
 if(password!==confirmation)return 'The passwords do not match.';
 return '';
}
export function savedAuthKey(apiUrl){return 'sb-'+new URL(apiUrl).hostname.split('.')[0]+'-auth-token';}
export function forgetSavedSignIn(apiUrl,storage){try{storage.removeItem(savedAuthKey(apiUrl));}catch{}}
