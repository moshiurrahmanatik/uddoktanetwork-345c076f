
CREATE TABLE public.gov_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id text NOT NULL,
  category_title text NOT NULL,
  category_icon text NOT NULL DEFAULT 'Globe',
  category_color text NOT NULL DEFAULT 'from-blue-500 to-blue-600',
  name text NOT NULL,
  description text,
  url text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gov_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "gov_services public read" ON public.gov_services
  FOR SELECT USING (true);
CREATE POLICY "gov_services admin insert" ON public.gov_services
  FOR INSERT WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "gov_services admin update" ON public.gov_services
  FOR UPDATE USING (public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "gov_services admin delete" ON public.gov_services
  FOR DELETE USING (public.has_role(auth.uid(),'admin'::app_role));

CREATE TRIGGER trg_gov_services_updated_at
  BEFORE UPDATE ON public.gov_services
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_gov_services_cat ON public.gov_services(category_id, sort_order);

-- Seed
INSERT INTO public.gov_services (category_id, category_title, category_icon, category_color, name, description, url, tags, sort_order) VALUES
('nid','জাতীয় পরিচয়পত্র (NID)','IdCard','from-blue-500 to-blue-600','NID অনলাইন পোর্টাল','NID যাচাই, সংশোধন, ডাউনলোড','https://services.nidw.gov.bd/',ARRAY['nid','পরিচয়পত্র'],10),

('birth','জন্ম ও মৃত্যু নিবন্ধন','BabyIcon','from-pink-500 to-rose-600','BDRIS — জন্ম নিবন্ধন','অনলাইন আবেদন ও যাচাই','https://bdris.gov.bd/',ARRAY['birth'],10),
('birth','জন্ম ও মৃত্যু নিবন্ধন','BabyIcon','from-pink-500 to-rose-600','জন্ম সনদ যাচাই','Birth Registration Verification','https://everify.bdris.gov.bd/',ARRAY['verify'],20),
('birth','জন্ম ও মৃত্যু নিবন্ধন','BabyIcon','from-pink-500 to-rose-600','জন্ম নিবন্ধন সংশোধন','তথ্য সংশোধন আবেদন','https://bdris.gov.bd/br/correction',ARRAY['correction'],30),
('birth','জন্ম ও মৃত্যু নিবন্ধন','BabyIcon','from-pink-500 to-rose-600','মৃত্যু নিবন্ধন','Death Registration','https://bdris.gov.bd/dr/application',ARRAY['death'],40),
('birth','জন্ম ও মৃত্যু নিবন্ধন','BabyIcon','from-pink-500 to-rose-600','মৃত্যু সনদ যাচাই','Death Certificate Verification (UDRN)','https://everify.bdris.gov.bd/UDRNVerification',ARRAY['death','verify'],50),

('passport','পাসপোর্ট ও ভিসা','Plane','from-indigo-500 to-purple-600','ই-পাসপোর্ট আবেদন','E-Passport অনলাইন আবেদন','https://www.epassport.gov.bd/',ARRAY['passport'],10),
('passport','পাসপোর্ট ও ভিসা','Plane','from-indigo-500 to-purple-600','পাসপোর্ট স্ট্যাটাস','Application Status Check','https://www.epassport.gov.bd/authorization/application-status',ARRAY[]::text[],20),
('passport','পাসপোর্ট ও ভিসা','Plane','from-indigo-500 to-purple-600','পুরাতন MRP স্ট্যাটাস','Machine Readable Passport','http://www.passport.gov.bd/OnlineStatus.aspx',ARRAY['mrp'],30),
('passport','পাসপোর্ট ও ভিসা','Plane','from-indigo-500 to-purple-600','ভিসা যাচাই','Bangladesh Visa Verification','https://visa.gov.bd/',ARRAY['visa'],40),

('land','ভূমি ও খতিয়ান','Landmark','from-amber-500 to-orange-600','ভূমি সেবা পোর্টাল','Land.gov.bd — মূল পোর্টাল','https://land.gov.bd/',ARRAY['land','ভূমি'],10),
('land','ভূমি ও খতিয়ান','Landmark','from-amber-500 to-orange-600','অনলাইন খতিয়ান','ই-পর্চা / খতিয়ান উত্তোলন','https://eporcha.gov.bd/',ARRAY['khatian','পর্চা'],20),
('land','ভূমি ও খতিয়ান','Landmark','from-amber-500 to-orange-600','ভূমি উন্নয়ন কর','অনলাইন কর পরিশোধ','https://ldtax.gov.bd/',ARRAY['tax','খাজনা'],30),
('land','ভূমি ও খতিয়ান','Landmark','from-amber-500 to-orange-600','নামজারি (মিউটেশন)','অনলাইন আবেদন','https://mutation.land.gov.bd/',ARRAY['mutation','নামজারি'],40),
('land','ভূমি ও খতিয়ান','Landmark','from-amber-500 to-orange-600','ভূমি অভিযোগ','ভূমি সংক্রান্ত অভিযোগ','https://complain.land.gov.bd/',ARRAY['complaint'],50),

('tax','কর ও রাজস্ব (NBR)','Receipt','from-emerald-500 to-teal-600','e-TIN নিবন্ধন','নতুন TIN আবেদন','https://secure.incometax.gov.bd/',ARRAY['tin'],10),
('tax','কর ও রাজস্ব (NBR)','Receipt','from-emerald-500 to-teal-600','আয়কর রিটার্ন','e-Return Filing','https://etaxnbr.gov.bd/',ARRAY['return'],20),
('tax','কর ও রাজস্ব (NBR)','Receipt','from-emerald-500 to-teal-600','NBR — মূল পোর্টাল','জাতীয় রাজস্ব বোর্ড','https://nbr.gov.bd/',ARRAY[]::text[],30),
('tax','কর ও রাজস্ব (NBR)','Receipt','from-emerald-500 to-teal-600','VAT অনলাইন','মূসক / VAT সিস্টেম','https://vat.gov.bd/',ARRAY['vat','মূসক'],40),
('tax','কর ও রাজস্ব (NBR)','Receipt','from-emerald-500 to-teal-600','কাস্টমস','Bangladesh Customs','https://customs.gov.bd/',ARRAY[]::text[],50),

('police','পুলিশ ও আইনি সেবা','ShieldCheck','from-red-500 to-rose-600','পুলিশ ক্লিয়ারেন্স','Police Clearance Certificate','https://pcc.police.gov.bd/',ARRAY['pcc'],10),
('police','পুলিশ ও আইনি সেবা','ShieldCheck','from-red-500 to-rose-600','অনলাইন GD','সাধারণ ডায়েরি দাখিল','https://gd.police.gov.bd/',ARRAY['gd'],20),
('police','পুলিশ ও আইনি সেবা','ShieldCheck','from-red-500 to-rose-600','৯৯৯ — জরুরি সেবা','National Emergency','https://999.gov.bd/',ARRAY['emergency'],30),
('police','পুলিশ ও আইনি সেবা','ShieldCheck','from-red-500 to-rose-600','ট্রাফিক ই-প্রসিকিউশন','মামলা চেক ও জরিমানা','https://prosecution.dmp.gov.bd/',ARRAY['traffic'],40),

('edu','শিক্ষা','GraduationCap','from-cyan-500 to-blue-600','শিক্ষা বোর্ড রেজাল্ট','SSC, HSC, JSC ফলাফল','https://eboardresults.com/',ARRAY['result'],10),
('edu','শিক্ষা','GraduationCap','from-cyan-500 to-blue-600','শিক্ষা মন্ত্রণালয়','Ministry of Education','https://moedu.gov.bd/',ARRAY[]::text[],20),
('edu','শিক্ষা','GraduationCap','from-cyan-500 to-blue-600','মাধ্যমিক ভর্তি (GSA)','Govt School Admission','https://gsa.teletalk.com.bd/',ARRAY['admission'],30),
('edu','শিক্ষা','GraduationCap','from-cyan-500 to-blue-600','একাদশ ভর্তি (XI Class)','HSC Admission','https://xiclassadmission.gov.bd/',ARRAY[]::text[],40),
('edu','শিক্ষা','GraduationCap','from-cyan-500 to-blue-600','UGC','University Grants Commission','https://ugc.gov.bd/',ARRAY[]::text[],50),
('edu','শিক্ষা','GraduationCap','from-cyan-500 to-blue-600','NTRCA','শিক্ষক নিবন্ধন','https://ntrca.gov.bd/',ARRAY['teacher'],60),

('health','স্বাস্থ্য সেবা','HeartPulse','from-rose-500 to-pink-600','সুরক্ষা — ভ্যাকসিন','টিকা নিবন্ধন ও সনদ','https://surokkha.gov.bd/',ARRAY['vaccine','টিকা'],10),
('health','স্বাস্থ্য সেবা','HeartPulse','from-rose-500 to-pink-600','স্বাস্থ্য মন্ত্রণালয়','MOHFW','https://mohfw.gov.bd/',ARRAY[]::text[],20),
('health','স্বাস্থ্য সেবা','HeartPulse','from-rose-500 to-pink-600','DGHS','Directorate General of Health','https://www.dghs.gov.bd/',ARRAY[]::text[],30),
('health','স্বাস্থ্য সেবা','HeartPulse','from-rose-500 to-pink-600','BMDC','ডাক্তার নিবন্ধন যাচাই','https://bmdc.org.bd/',ARRAY['doctor'],40),

('utility','ইউটিলিটি বিল','Zap','from-yellow-500 to-amber-600','বিদ্যুৎ বিল (DPDC)','ঢাকা পাওয়ার ডিস্ট্রিবিউশন','https://www.dpdc.org.bd/',ARRAY['electricity'],10),
('utility','ইউটিলিটি বিল','Zap','from-yellow-500 to-amber-600','বিদ্যুৎ বিল (DESCO)','ঢাকা ইলেকট্রিক সাপ্লাই','https://www.desco.org.bd/',ARRAY['electricity'],20),
('utility','ইউটিলিটি বিল','Zap','from-yellow-500 to-amber-600','পল্লী বিদ্যুৎ (REB)','BREB Bill Pay','https://www.rebpbs.com/',ARRAY['palli bidyut'],30),
('utility','ইউটিলিটি বিল','Zap','from-yellow-500 to-amber-600','WASA বিল (ঢাকা)','পানির বিল','https://dwasa.org.bd/',ARRAY['water'],40),
('utility','ইউটিলিটি বিল','Zap','from-yellow-500 to-amber-600','তিতাস গ্যাস','Titas Gas Bill','https://titasgas.org.bd/',ARRAY['gas'],50),
('utility','ইউটিলিটি বিল','Zap','from-yellow-500 to-amber-600','BTCL বিল','টেলিফোন বিল','https://btcl.com.bd/',ARRAY['telephone'],60),

('job','চাকরি ও কর্মসংস্থান','Briefcase','from-violet-500 to-purple-600','BPSC — সরকারি চাকরি','BCS ও সরকারি নিয়োগ','https://bpsc.gov.bd/',ARRAY['bcs','job'],10),
('job','চাকরি ও কর্মসংস্থান','Briefcase','from-violet-500 to-purple-600','Teletalk Jobs','সরকারি চাকরির আবেদন','https://alljobs.teletalk.com.bd/',ARRAY['alljobs'],20),
('job','চাকরি ও কর্মসংস্থান','Briefcase','from-violet-500 to-purple-600','BMET — বিদেশগামী','Bureau of Manpower','https://www.bmet.gov.bd/',ARRAY['overseas'],30),
('job','চাকরি ও কর্মসংস্থান','Briefcase','from-violet-500 to-purple-600','প্রবাসী কল্যাণ','Wage Earners Welfare','https://probashi.gov.bd/',ARRAY[]::text[],40),

('business','ব্যবসা ও বাণিজ্য','Building2','from-slate-500 to-slate-700','ট্রেড লাইসেন্স','ইউনিয়ন/পৌর/সিটি কর্পো','https://services.lgd.gov.bd/',ARRAY['trade'],10),
('business','ব্যবসা ও বাণিজ্য','Building2','from-slate-500 to-slate-700','RJSC — কোম্পানি নিবন্ধন','Registrar of Joint Stock','https://app.roc.gov.bd/',ARRAY['company'],20),
('business','ব্যবসা ও বাণিজ্য','Building2','from-slate-500 to-slate-700','BIDA — বিনিয়োগ','One Stop Service','https://bidaquickserv.org/',ARRAY['invest'],30),
('business','ব্যবসা ও বাণিজ্য','Building2','from-slate-500 to-slate-700','EPB — রপ্তানি','Export Promotion Bureau','https://epb.gov.bd/',ARRAY['export'],40),

('transport','পরিবহন (BRTA)','Truck','from-orange-500 to-red-600','BRTA সেবা','ড্রাইভিং লাইসেন্স/গাড়ি','https://bsp.brta.gov.bd/',ARRAY['driving'],10),
('transport','পরিবহন (BRTA)','Truck','from-orange-500 to-red-600','DL ভেরিফিকেশন','Driving License Check','https://dlchecker.brta.gov.bd/',ARRAY[]::text[],20),
('transport','পরিবহন (BRTA)','Truck','from-orange-500 to-red-600','যানবাহন তথ্য','Vehicle Information','https://vehicle.brta.gov.bd/',ARRAY[]::text[],30),

('social','সমাজসেবা ও ভাতা','HandHeart','from-teal-500 to-emerald-600','সমাজসেবা অধিদপ্তর','DSS — বয়স্ক/বিধবা ভাতা','https://dss.gov.bd/',ARRAY['allowance'],10),
('social','সমাজসেবা ও ভাতা','HandHeart','from-teal-500 to-emerald-600','MIS ভাতা পেমেন্ট','ভাতা পরিশোধ যাচাই','https://mis.bhata.gov.bd/',ARRAY[]::text[],20),
('social','সমাজসেবা ও ভাতা','HandHeart','from-teal-500 to-emerald-600','প্রতিবন্ধী সেবা','Disability ID Card','https://www.dis.gov.bd/',ARRAY['disability'],30),
('social','সমাজসেবা ও ভাতা','HandHeart','from-teal-500 to-emerald-600','মুক্তিযোদ্ধা পোর্টাল','Freedom Fighter Welfare','https://mlwa.gov.bd/',ARRAY[]::text[],40),

('agri','কৃষি ও মৎস্য','Sprout','from-lime-500 to-green-600','কৃষি মন্ত্রণালয়','Ministry of Agriculture','https://moa.gov.bd/',ARRAY[]::text[],10),
('agri','কৃষি ও মৎস্য','Sprout','from-lime-500 to-green-600','DAE','Department of Agri Extension','http://dae.gov.bd/',ARRAY[]::text[],20),
('agri','কৃষি ও মৎস্য','Sprout','from-lime-500 to-green-600','মৎস্য অধিদপ্তর','Department of Fisheries','http://www.fisheries.gov.bd/',ARRAY[]::text[],30),
('agri','কৃষি ও মৎস্য','Sprout','from-lime-500 to-green-600','প্রাণিসম্পদ','Livestock Services','http://www.dls.gov.bd/',ARRAY[]::text[],40),

('law','বিচার ও মামলা','Scale','from-stone-500 to-stone-700','মামলার তথ্য','অনলাইন কজলিস্ট/মামলা','https://causelist.judiciary.gov.bd/',ARRAY['case'],10),
('law','বিচার ও মামলা','Scale','from-stone-500 to-stone-700','সুপ্রিম কোর্ট','Supreme Court of Bangladesh','https://www.supremecourt.gov.bd/',ARRAY[]::text[],20),
('law','বিচার ও মামলা','Scale','from-stone-500 to-stone-700','আইনি সহায়তা','Legal Aid Services','https://nlaso.gov.bd/',ARRAY['legal aid'],30),

('info','তথ্য ও সাধারণ','Phone','from-sky-500 to-cyan-600','৩৩৩ — সরকারি তথ্য','National Helpline 333','https://www.333.gov.bd/',ARRAY['helpline'],10),
('info','তথ্য ও সাধারণ','Phone','from-sky-500 to-cyan-600','MyGov','সব সেবা এক ছাদের নিচে','https://www.mygov.bd/',ARRAY['mygov'],20),
('info','তথ্য ও সাধারণ','Phone','from-sky-500 to-cyan-600','জাতীয় তথ্য বাতায়ন','National Web Portal','https://bangladesh.gov.bd/',ARRAY[]::text[],30),
('info','তথ্য ও সাধারণ','Phone','from-sky-500 to-cyan-600','একসেবা','ekShop / ekPay','https://ekpay.gov.bd/',ARRAY['ekpay'],40),
('info','তথ্য ও সাধারণ','Phone','from-sky-500 to-cyan-600','Form Portal','সব সরকারি ফর্ম','https://forms.mygov.bd/',ARRAY['form'],50);
