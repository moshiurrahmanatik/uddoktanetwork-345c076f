## সমস্যা

`moshiuratik@gmail.com` অ্যাকাউন্ট ডাটাবেসে আছে এবং ইমেইল কনফার্মড, কিন্তু `35@atik@782` পাসওয়ার্ডটি সার্ভারের সংরক্ষিত হ্যাশের সাথে মিলছে না — তাই Supabase Auth লগইন রিজেক্ট করছে। (auth.users টেবিলে সরাসরি SQL UPDATE-এর পারমিশন নেই, তাই Auth Admin API দিয়ে রিসেট করতে হবে।)

## সমাধান

একটি ছোট edge function বানিয়ে service role key দিয়ে `moshiuratik@gmail.com` এর পাসওয়ার্ড `35@atik@782`-এ সেট করব, একবার চালাব, তারপর function ডিলিট করব।

### পদক্ষেপ

1. `supabase/functions/reset-admin-password/index.ts` তৈরি — admin client দিয়ে user খুঁজে `auth.admin.updateUserById` কল করে পাসওয়ার্ড রিসেট ও email confirm করবে।
2. Function deploy ও invoke (একবার)।
3. সফল হলে function ফাইল ও deployment ডিলিট।
4. আপনি `/auth` থেকে `moshiuratik@gmail.com` + `35@atik@782` দিয়ে লগইন করবেন → `/admin` panel-এ রিডাইরেক্ট হবে।

কোনো কোড/UI ফাইল চেঞ্জ হবে না — শুধু সার্ভার-সাইড পাসওয়ার্ড রিসেট।
