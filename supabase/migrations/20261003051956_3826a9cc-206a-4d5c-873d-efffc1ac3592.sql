ALTER TABLE public.print_templates ADD COLUMN IF NOT EXISTS layers jsonb NOT NULL DEFAULT '[]';

UPDATE public.print_templates SET layers = '[{"text":"আপনার নাম","x":0.5,"y":0.42,"size":5,"color":"#facc15","bold":true,"align":"center"},{"text":"পদবি / প্রতিষ্ঠানের নাম","x":0.5,"y":0.52,"size":3.5,"color":"#ffffff","bold":false,"align":"center"},{"text":"মোবাইল: 01XXXXXXXXX","x":0.5,"y":0.62,"size":3,"color":"#ffffff","bold":false,"align":"center"}]' WHERE storage_path = 'samples/visiting-card.jpg';

UPDATE public.print_templates SET layers = '[{"text":"আপনার নাম","x":0.5,"y":0.08,"size":6,"color":"#ffffff","bold":true,"align":"center"},{"text":"ঠিকানা ও যোগাযোগ","x":0.5,"y":0.15,"size":3,"color":"#ffffff","bold":false,"align":"center"}]' WHERE storage_path = 'samples/cv.jpg';

UPDATE public.print_templates SET layers = '[{"text":"সম্মাননা সনদ","x":0.5,"y":0.2,"size":6,"color":"#facc15","bold":true,"align":"center"},{"text":"এই সনদপত্র প্রদান করা হলো","x":0.5,"y":0.35,"size":3.5,"color":"#ffffff","bold":false,"align":"center"},{"text":"প্রাপকের নাম","x":0.5,"y":0.5,"size":5.5,"color":"#ffffff","bold":true,"align":"center"},{"text":"তারিখ: ........................","x":0.5,"y":0.75,"size":3,"color":"#ffffff","bold":false,"align":"center"}]' WHERE storage_path = 'samples/certificate.jpg';

UPDATE public.print_templates SET layers = '[{"text":"প্রতিষ্ঠানের নাম","x":0.5,"y":0.07,"size":5.5,"color":"#ffffff","bold":true,"align":"center"},{"text":"ঠিকানা, মোবাইল, ইমেইল","x":0.5,"y":0.13,"size":2.8,"color":"#ffffff","bold":false,"align":"center"}]' WHERE storage_path = 'samples/letterhead.jpg';

UPDATE public.print_templates SET layers = '[{"text":"অনুষ্ঠানের নাম","x":0.5,"y":0.18,"size":6,"color":"#facc15","bold":true,"align":"center"},{"text":"আয়োজক: ........................","x":0.5,"y":0.82,"size":3.5,"color":"#ffffff","bold":false,"align":"center"},{"text":"তারিখ ও স্থান: ........................","x":0.5,"y":0.88,"size":3,"color":"#ffffff","bold":false,"align":"center"}]' WHERE storage_path = 'samples/memorial.jpg';

UPDATE public.print_templates SET layers = '[{"text":"২০২৬","x":0.5,"y":0.1,"size":9,"color":"#facc15","bold":true,"align":"center"},{"text":"আপনার প্রতিষ্ঠানের নাম","x":0.5,"y":0.9,"size":4,"color":"#ffffff","bold":true,"align":"center"}]' WHERE storage_path = 'samples/calendar.jpg';

UPDATE public.print_templates SET layers = '[{"text":"নোটিশ","x":0.5,"y":0.1,"size":6,"color":"#ffffff","bold":true,"align":"center"},{"text":"এতদ্দ্বারা জানানো যাইতেছে যে, ........................","x":0.5,"y":0.35,"size":3.5,"color":"#ffffff","bold":false,"align":"center"},{"text":"তারিখ: ........................","x":0.5,"y":0.8,"size":3,"color":"#ffffff","bold":false,"align":"center"}]' WHERE storage_path = 'samples/notice.jpg';

UPDATE public.print_templates SET layers = '[{"text":"দোকানের নাম","x":0.5,"y":0.06,"size":5.5,"color":"#ffffff","bold":true,"align":"center"},{"text":"ঠিকানা ও মোবাইল","x":0.5,"y":0.12,"size":2.8,"color":"#ffffff","bold":false,"align":"center"},{"text":"ক্রেতার নাম: ........................","x":0.08,"y":0.2,"size":3,"color":"#ffffff","bold":false,"align":"left"}]' WHERE storage_path = 'samples/cashmemo.jpg';