"""Author-curated seeds + limited synthetic question variants (not real chat logs).
Rebuild from bundled 3.6 baseline snapshots; generated JSON is already included.
"""
import json
from pathlib import Path
from rag.knowledge import normalize

ROOT=Path(__file__).resolve().parent
docs=json.loads((ROOT/'baseline_data/knowledge.json').read_text(encoding='utf8'))
intents=json.loads((ROOT/'baseline_data/intents.json').read_text(encoding='utf8'))
evaluation=json.loads((ROOT/'baseline_data/evaluation.json').read_text(encoding='utf8'))
assert len(intents)==18, "Use the original 3.6 corpus for regeneration"
BC='https://www.bluecross.org.uk/advice/'
CP='https://www.cats.org.uk/help-and-advice/'
DT='https://www.dogstrust.org.uk/dog-advice/'
ASP='https://www.aspca.org/pet-care/'
DOG=ASP+'dog-care/general-dog-care'
CAT=ASP+'cat-care/general-cat-care'
TRAIN=BC+'dog/behaviour-and-training/dog-and-puppy-training'
PREP=CP+'getting-a-cat/preparing-for-a-cat'
KITTEN=CP+'getting-a-cat/bringing-a-new-kitten-home'
def add(id,title,animal,category,publisher,url,body,phrases,tests):
    doc=id.replace('_','-')
    docs.append(dict(id=doc,title=title,species=animal,category=category,publisher=publisher,url=url,
                     text=body,keywords=title,accessed='2026-12-26'))
    intents.append(dict(id=id,title=title,documents=[doc],phrases=phrases.split('|')))
    evaluation.extend(dict(question=q,expected=id) for q in tests.split('|'))

add('dog_care_tips','Mẹo chăm sóc chó','dog','Chăm sóc cơ bản','ASPCA',DOG,
'Gợi ý chăm chó mỗi ngày: chuẩn bị thức ăn đúng giai đoạn phát triển và nước sạch; cho chó vận động phù hợp; bố trí chỗ nằm khô sạch; chải lông, vệ sinh bát ăn và giữ lịch khám thú y. Khi ra ngoài, dùng dây dắt và thu gom chất thải.',
'mẹo chăm chó|cách chăm sóc chó|kinh nghiệm nuôi chó|bí quyết nuôi cún|chăm cún mỗi ngày|hướng dẫn chăm chó tại nhà|chăm chó sao cho tốt|nuôi chó cần lưu ý gì|mẹo nuôi chó khỏe|chia sẻ cách chăm sóc chó|tips chăm cún|lịch chăm sóc chó hàng ngày',
'cho mình vài mẹo chăm chó các kiểu|cún nhà mình cần chăm sóc hằng ngày ra sao')
add('cat_care_tips','Mẹo chăm sóc mèo','cat','Chăm sóc cơ bản','Cats Protection',PREP,
'Mỗi ngày kiểm tra nước, thức ăn và khay cát; tạo chỗ nghỉ yên tĩnh, trụ cào và chỗ leo lên cao an toàn. Dành thời gian chơi cùng mèo, chải lông phù hợp và để mèo chủ động tương tác.',
'mẹo chăm mèo|cách chăm sóc mèo|kinh nghiệm nuôi mèo|bí quyết nuôi mèo|chăm mèo mỗi ngày|hướng dẫn chăm mèo tại nhà|chăm mèo sao cho tốt|nuôi mèo cần lưu ý gì|mẹo nuôi mèo khỏe|tips chăm boss mèo|lịch chăm sóc mèo hàng ngày|mẹo chăm kitten',
'chỉ mình vài mẹo nuôi mèo|mỗi ngày cần làm gì để chăm mèo')
add('pet_care_tips','Thói quen chăm sóc chó mèo','all','Chăm sóc cơ bản','CDC','https://www.cdc.gov/healthy-pets/about/',
'Duy trì thói quen chăm sóc thú cưng: theo dõi việc ăn uống và sinh hoạt, giữ đồ dùng sạch, rửa tay sau khi dọn chất thải và sắp xếp lịch khám thú y. Nhu cầu của chó và mèo khác nhau; hãy cho biết bạn nuôi loài nào nếu muốn hướng dẫn chi tiết.',
'mẹo chăm thú cưng|kinh nghiệm nuôi vật nuôi|chăm pet hằng ngày|cách chăm sóc chó mèo|mẹo chăm sóc vật nuôi|tips nuôi pet|lịch chăm sóc thú cưng|chăm chó và mèo mỗi ngày|bí quyết chăm pet|thói quen chăm sóc thú cưng|mẹo nuôi thú cưng khỏe|chăm sóc pet tại nhà',
'hướng dẫn chăm sóc vật nuôi mỗi ngày|xin vài bí quyết chăm thú cưng')
add('dog_toilet','Dạy chó đi vệ sinh đúng chỗ','dog','Huấn luyện','Blue Cross',BC+'dog/behaviour-and-training/toilet-training-a-puppy',
'Chọn một vị trí vệ sinh phù hợp, đưa chó con đến đó đều đặn sau khi ngủ dậy, ăn hoặc chơi. Khen thưởng ngay khi chó đi đúng chỗ. Nếu có sự cố trong nhà, dọn sạch và kiên nhẫn điều chỉnh lịch; không quát mắng.',
'dạy chó đi vệ sinh đúng chỗ|tập cún đi tè đúng nơi|huấn luyện chó đi ị|cún tè bậy trong nhà|chó con đi vệ sinh lung tung|tập chó đi toilet|dạy puppy đi vệ sinh|chó đi tiểu sai chỗ|luyện chó đi vệ sinh ngoài sân|dạy cún dùng chỗ vệ sinh|chó con ị sai chỗ|sửa thói quen tè bậy của chó',
'cún hay tè ra sàn làm sao tập đúng chỗ|làm sao dạy chó con không ị trong nhà')
add('dog_chewing','Chó gặm cắn đồ đạc','dog','Hành vi','Blue Cross',BC+'dog/behaviour-and-training/dogs-and-chewing',
'Gặm là hành vi tự nhiên. Cất giày dép và vật dễ nuốt, cung cấp đồ gặm dành cho chó phù hợp kích cỡ và giám sát khi chơi. Tăng hoạt động giải trí hợp lý, chuyển hướng sang đồ chơi thay vì phạt. Nếu hành vi thay đổi đột ngột hoặc chó ăn vật lạ, liên hệ bác sĩ thú y.',
'chó hay cắn đồ|cún gặm giày dép|chó phá đồ đạc|chó nhai đồ trong nhà|puppy hay gặm bàn ghế|chó cắn sofa|chó con cắn đồ linh tinh|sửa thói quen gặm đồ của cún|chó thích nhai đồ vật|cún phá dép|chó gặm chân bàn|làm sao chó bớt cắn đồ',
'cún cứ gặp dép là nhai|chó nhà mình gặm hết đồ đạc')
add('dog_training','Huấn luyện lệnh cơ bản cho chó','dog','Huấn luyện','Blue Cross',TRAIN,
'Bắt đầu ở nơi ít xao nhãng, chọn một tín hiệu ngắn như ngồi hoặc nằm. Khen và thưởng ngay khi chó thực hiện đúng, tập từng buổi ngắn và tăng độ khó từ từ. Không ép chó vào tư thế hoặc trừng phạt khi chưa hiểu.',
'dạy chó ngồi|huấn luyện chó cơ bản|dạy cún nằm|tập chó nghe lệnh|dạy chó đứng yên|lệnh sit cho chó|cách tập lệnh stay chó|dạy cún obey|chó không nghe lời tập sao|huấn luyện puppy tại nhà|tập phản xạ lệnh cho chó|dạy chó bằng phần thưởng',
'làm sao tập lệnh nằm cho cún|mình muốn huấn luyện cún nghe hiệu lệnh đơn giản')
add('dog_leash','Tập đi dây dắt cho chó','dog','Huấn luyện','Blue Cross',BC+'dog/behaviour-and-training/how-to-stop-your-dog-pulling-on-the-lead',
'Bắt đầu tại nơi yên tĩnh. Khi chó đi cạnh bạn với dây chùng, hãy khen và thưởng. Nếu chó kéo căng dây, dừng lại rồi tiếp tục khi dây thả lỏng. Kiên trì và tránh giật dây hoặc dùng lực.',
'chó kéo dây dắt|tập cún đi dây|chó giật dây khi đi dạo|dạy chó đi bộ cạnh chủ|huấn luyện chó đi leash|chó kéo xích|chó lôi chủ khi đi đường|tập dây dắt cho puppy|chó đi dây không ngoan|chó kéo chạy khi dắt|luyện chó đi dây chùng|cún kéo dây liên tục',
'đi bộ với cún mà dây luôn căng|chó cứ kéo mình về phía trước lúc dắt')
add('dog_recall','Dạy chó quay về khi gọi','dog','Huấn luyện','Dogs Trust',DT+'training/basics/recall-training?obOrigUrl=true',
'Luyện gọi tên và tín hiệu quay về trong khu vực kín, ít xao nhãng. Thưởng khi chó đến cạnh bạn; tăng dần độ khó. Giữ dây dắt ở nơi công cộng cho tới khi có thể bảo đảm an toàn, không phạt khi chó quay lại.',
'gọi chó không về|dạy chó chạy về khi gọi|tập cún nghe tên|huấn luyện recall cho chó|gọi cún lại đây|chó không chịu quay lại|dạy puppy chạy đến khi gọi|chó phớt lờ tiếng gọi|chó gọi mãi không tới|tập chó phản hồi tên|cách dạy chó lệnh come|chó không nghe gọi tên',
'làm thế nào để cún chạy lại khi mình gọi|gọi tên chó mà nó chẳng đến')
add('dog_alone','Giúp chó quen ở nhà một mình','dog','Hành vi','Blue Cross',BC+'dog/home-alone-separation-anxiety-in-dogs',
'Cho chó làm quen với những lần xa chủ rất ngắn khi đang bình tĩnh, tăng dần theo khả năng của chó. Chuẩn bị chỗ nghỉ, nước và đồ chơi phù hợp; sắp xếp người chăm nếu vắng lâu. Nếu chó rất căng thẳng lúc ở một mình, nhờ bác sĩ thú y hoặc chuyên gia hành vi hỗ trợ.',
'chó ở nhà một mình|cún sợ chủ đi làm|tập chó ở một mình|chó lo lắng khi xa chủ|đi làm để chó ở nhà|chó rên khi mình ra ngoài|cún sợ bị bỏ lại|chó không chịu ở nhà một mình|puppy ở nhà khi chủ vắng|chó bám chủ quá|tập cho cún quen xa chủ|chó buồn khi chủ đi vắng',
'mình đi học cún không chịu ở nhà một mình|chó căng thẳng mỗi lúc cả nhà ra ngoài')
add('dog_barking','Chó sủa nhiều','dog','Hành vi','Dogs Trust',DT+'training/unwanted-behaviours/stop-your-dog-barking',
'Ghi lại lúc và hoàn cảnh chó sủa để tìm tác nhân, chẳng hạn tiếng động hay người đi ngang. Giảm tiếp xúc với tác nhân khi có thể và thưởng hành vi bình tĩnh. Không la hét hay dùng hình phạt; nếu kéo dài, tìm chuyên gia hành vi.',
'chó sủa nhiều|cún sủa liên tục|chó sủa người lạ|làm sao chó bớt sủa|chó sủa khi có khách|chó nghe tiếng ngoài cửa là sủa|cún sủa ồn|chó sủa cả ngày|chó hay sủa bậy|tập chó ngừng sủa|chó sủa hàng xóm|chó sủa không ngớt',
'bé cún cứ có người đi ngang lại sủa|làm gì để chó không sủa ầm ĩ')
add('dog_noise','Chó sợ tiếng động lớn','dog','Hành vi','Blue Cross',BC+'dog/behaviour-and-training/dogs-and-fireworks',
'Chuẩn bị một góc kín, quen thuộc, cho chó tự chọn chỗ ẩn khi có tiếng động lớn. Giữ môi trường bình tĩnh, không ép ra ngoài hay trách phạt. Nếu chó hoảng sợ nhiều, hãy trao đổi với bác sĩ thú y hoặc chuyên gia hành vi trước các dịp ồn ào.',
'chó sợ pháo hoa|cún sợ tiếng sấm|chó hoảng khi nghe tiếng lớn|chó sợ tiếng ồn|chó trốn khi mưa giông|cún run khi có pháo hoa|chó sợ tiếng nổ|giúp chó bình tĩnh khi ồn|chó sợ sấm sét|cún sợ tiếng động mạnh|chó khó chịu vì âm thanh lớn|chăm chó dịp pháo hoa',
'mỗi lần trời giông cún lại trốn|làm sao giúp chó khi nghe pháo hoa')
add('dog_travel','Đi xe cùng chó','dog','An toàn','Blue Cross',BC+'dog/travelling-with-your-dog-by-car',
'Cho chó làm quen với xe từ từ qua những chuyến đi ngắn. Dùng dụng cụ giữ an toàn phù hợp, giữ thông thoáng và chuẩn bị nước. Không để chó trong xe đỗ một mình; nếu chó rất căng thẳng khi đi xe, hỏi bác sĩ thú y.',
'chó đi ô tô|đưa cún đi xe hơi|chó đi du lịch bằng xe|chở chó đi xa|tập chó quen xe ô tô|đi taxi với cún|an toàn khi chở chó bằng xe|chó sợ đi xe hơi|cho chó lên xe đi chơi|chuẩn bị chuyến đi xe cho chó|cún đi xe đường dài|chở cún trong ô tô',
'đi xa bằng ô tô cùng chó cần chuẩn bị gì|cún chưa quen ngồi xe hơi')
add('dog_toys','Đồ chơi dành cho chó','dog','Giải trí','Blue Cross',BC+'dog/behaviour-and-training/five-best-puppy-and-dog-toys',
'Chọn đồ chơi phù hợp kích cỡ và cách chơi của chó. Bóng không được quá nhỏ để nuốt; kiểm tra hư hỏng thường xuyên. Thử đồ chơi gặm hoặc đồ chơi tìm thức ăn dưới sự giám sát, đổi món để giữ hứng thú.',
'đồ chơi cho chó|mua đồ chơi cún|chọn bóng cho chó|đồ gặm cho puppy|chó nên chơi đồ chơi gì|đồ chơi an toàn cho cún|toy cho chó con|đồ chơi nào hợp với chó|chọn đồ chơi gặm của chó|đồ chơi cho cún ở nhà|chó chơi bóng loại nào|đồ chơi giải trí chó',
'cún con chơi món đồ nào an toàn|nên chọn loại đồ chơi gì cho chó')
add('dog_indoor_games','Trò chơi trong nhà cho chó','dog','Giải trí','Blue Cross',BC+'dog/indoor-games-for-dogs',
'Thử trò tìm đồ chơi, tìm thức ăn trong đồ chơi phù hợp hoặc nhặt đồ chơi mềm tại khu vực không trơn trượt. Chơi từng buổi ngắn, quan sát mức hứng thú và cho chó nghỉ khi cần.',
'trò chơi trong nhà cho chó|chơi với chó ngày mưa|cún chơi gì khi không đi ra ngoài|game cho chó trong nhà|bày trò cho chó ở nhà|tìm đồ chơi cùng cún|chơi trốn tìm với chó|giải trí cho chó trong phòng|chó chơi trong nhà lúc trời mưa|hoạt động trong nhà cho cún|trò tìm đồ cho chó|chơi cùng puppy trong nhà',
'trời mưa không dắt chó ra ngoài thì chơi gì|gợi ý game trong phòng cho cún')
add('cat_play','Vui chơi và kích thích mèo','cat','Giải trí','Cats Protection',CP+'cat-behaviour/cats-and-play',
'Thử trò đuổi theo cần câu đồ chơi, bóng phù hợp hoặc tìm đồ chơi. Chơi nhiều buổi ngắn, để mèo có cơ hội bắt được đồ chơi. Giám sát đồ có dây hay chi tiết dễ nuốt, cất đi khi không chơi.',
'chơi với mèo thế nào|mèo nên chơi gì|đồ chơi cho mèo|trò chơi cho kitten|mèo buồn chán chơi gì|cần câu mèo chơi sao|giải trí cho mèo|mua toy cho mèo|mèo thích chơi trò gì|cách vận động cho mèo|chơi với mèo con|mèo cần vui chơi',
'ở nhà chơi trò nào cùng mèo|làm gì cho mèo đỡ chán')
add('cat_scratching','Mèo cào đồ đạc','cat','Hành vi','Cats Protection',CP+'cat-behaviour/scratching',
'Cào là hành vi bình thường. Đặt trụ cào chắc chắn gần vị trí mèo thường cào hoặc nơi ngủ, thử bề mặt ngang và đứng phù hợp. Khen khi mèo dùng trụ, bảo vệ nội thất tạm thời và tránh phạt.',
'mèo cào sofa|mèo cào bàn ghế|dạy mèo dùng trụ cào|mèo cào đồ đạc|mèo cào ghế|chặn mèo cào nội thất|mèo cào đồ trong nhà|mua trụ cào mèo|mèo cào tường|làm sao mèo bớt cào ghế|mèo cào chăn|mèo không dùng bàn cào',
'mèo cứ cào rách ghế nhà mình|hướng dẫn cho mèo quen cây cào')
add('cat_settle','Mèo làm quen nhà mới','cat','Hành vi','Cats Protection',CP+'getting-a-cat/bringing-a-cat-home',
'Đón mèo vào một phòng yên tĩnh có nước, thức ăn, khay cát và chỗ ẩn. Cho mèo tự khám phá, không kéo mèo ra khỏi nơi trốn hay ép bế. Nếu mèo có thay đổi bất thường về ăn uống hoặc sinh hoạt, liên hệ bác sĩ thú y.',
'mèo mới về nhà hay trốn|mèo sợ nhà mới|giúp mèo quen nhà mới|mèo mới nhận nuôi chưa dám ra|mèo con mới về trốn dưới gầm|cho mèo thích nghi nhà mới|mèo chưa quen chủ mới|mèo mới đón về nhút nhát|mèo chuyển nhà cần làm gì|mèo lạ nhà trốn|mèo mới về không cho bế|giúp kitten làm quen nơi ở mới',
'mới đón bé mèo về mà nó cứ trốn|làm sao để mèo thích nghi khi đổi nhà')
add('cat_introduction','Giới thiệu hai mèo với nhau','cat','Hành vi','Cats Protection',KITTEN,
'Bố trí khu vực riêng cho từng mèo, làm quen qua mùi trên chăn hoặc vật dụng trước. Tiến tới gặp có kiểm soát, cho cả hai lối rút lui và đồ dùng riêng. Không ép tiếp xúc; nếu xung đột kéo dài, hỏi chuyên gia.',
'cho hai mèo làm quen|mèo cũ gặp mèo mới|giới thiệu mèo mới cho mèo nhà|hai mèo lần đầu gặp|nuôi thêm mèo cách làm quen|hai con mèo chưa thân|mèo mới và mèo cũ không hòa hợp|cho kitten gặp mèo lớn|mèo ghen với mèo mới|mèo mới gặp mèo đang nuôi|làm sao hai mèo thân nhau|tập mèo làm quen đồng loại',
'đã có mèo rồi giờ đón thêm một bé làm quen sao|hai bé mèo mới gặp nhau cần làm gì')
add('dog_cat_introduction','Giới thiệu chó và mèo','all','Hành vi','Blue Cross',BC+'pets/introducing-dogs-and-cats',
'Chuẩn bị khu vực riêng cho mèo mà chó không thể vào, cho làm quen qua mùi trước. Gặp nhau từ từ, có giám sát, giữ chó được kiểm soát và mèo có lối rút lui. Không buộc hai con ở gần nhau; không phải thú cưng nào cũng phù hợp sống cùng.',
'chó và mèo làm quen|cho chó gặp mèo|giới thiệu mèo với chó|chó mèo sống chung|nuôi chó rồi nuôi thêm mèo|làm sao chó mèo hòa hợp|mèo mới gặp chó nhà|chó mới gặp mèo cũ|cho cún làm quen mèo|chó và mèo lần đầu gặp|tập chó sống với mèo|nuôi mèo và chó chung nhà',
'nhà có cún giờ đón mèo cần giới thiệu sao|giúp hai loài chó mèo quen nhau')
add('cat_visitors','Mèo gặp khách và người lạ','cat','Hành vi','Cats Protection',CP+'caring-for-your-cat/cats-and-your-family/meeting-other-people',
'Cho mèo tiếp xúc dần với từng người trong không gian yên tĩnh, để mèo chủ động đến gần. Chuẩn bị chỗ ẩn và lối rút lui. Khách không nên đuổi theo, ép vuốt ve hoặc bế mèo khi mèo chưa thoải mái.',
'mèo sợ người lạ|mèo trốn khi có khách|mèo nhát người|tập mèo gặp khách|mèo không thích khách|mèo thấy người lạ là chạy|giúp mèo bớt sợ người|mèo ngại người mới|mèo không cho khách vuốt|mèo trốn lúc nhà có người|cho mèo quen người lạ|mèo sợ khách đến nhà',
'nhà có bạn tới chơi mèo chạy trốn|có cách giúp mèo bình tĩnh trước khách lạ không')
add('cat_travel','Đưa mèo đi xe bằng lồng vận chuyển','cat','An toàn','Cats Protection',CP+'caring-for-your-cat/home-and-environment/travelling-with-your-cat',
'Chọn lồng chắc chắn, đủ thoáng và đủ chỗ đổi tư thế. Đặt lồng mở ở nơi quen từ trước chuyến đi và cho mèo tự khám phá. Cố định lồng an toàn trong xe, không thả mèo tự do, hạn chế chuyến đi không cần thiết.',
'mèo đi ô tô|chở mèo đi xa|lồng vận chuyển mèo|mèo sợ đi xe|đưa mèo đi du lịch|tập mèo vào lồng|chọn carrier cho mèo|mèo không chịu vào lồng đi xe|chuẩn bị xe cho mèo|đi taxi với mèo|chọn hộp chở mèo|mèo ngại lồng vận chuyển',
'đưa mèo đi khám bằng ô tô cần lồng thế nào|mèo sợ chiếc carrier làm sao tập quen')
add('cat_indoor','Làm phong phú không gian mèo trong nhà','cat','Môi trường','Cats Protection',CP+'getting-a-cat/choosing-a-cat',
'Mèo sống trong nhà cần cơ hội vận động và thực hiện hành vi tự nhiên. Tạo nhiều điểm nghỉ, chỗ cao an toàn, trụ cào và thời gian chơi mỗi ngày. Cân nhắc tính cách, sức khỏe và môi trường trước khi quyết định cách nuôi.',
'nuôi mèo trong chung cư|mèo sống trong căn hộ|nuôi mèo indoor|mèo trong nhà không ra ngoài|làm phong phú môi trường mèo|mèo ở phòng trọ|nuôi mèo căn hộ nhỏ|mèo indoor cần gì|không gian sống trong nhà cho mèo|mèo ở chung cư chơi gì|môi trường phong phú cho mèo|mèo chỉ ở trong nhà',
'căn hộ nhỏ nuôi mèo cần bố trí sao|mèo indoor không ra ngoài cần lưu ý gì')
add('pet_hot_weather','Chăm thú cưng khi trời nóng','all','An toàn','AVMA','https://avma.org/resources/pet-owners/petcare/warm-weather-pet-safety',
'Bảo đảm nước sạch và bóng mát, bố trí nơi nghỉ thoáng. Với chó, chọn giờ mát để đi dạo và tránh mặt đường nóng. Không để thú cưng trong xe đỗ kể cả mở hé cửa. Nếu nghi thú cưng gặp vấn đề vì nhiệt, liên hệ thú y ngay.',
'chăm chó trời nóng|mèo mùa hè chăm sao|thú cưng ngày nắng nóng|chó đi dạo trời nóng|chống nóng cho cún|mèo nóng bức|chăm pet mùa hè|giữ mát chó mèo|chó cần bóng mát|mèo ngày hè|thú cưng thời tiết nóng|nuôi chó mèo mùa nóng',
'mùa hè nắng gắt chăm cún ra sao|giữ mèo dễ chịu khi trời oi nóng')
add('cat_water','Nước uống cho mèo','cat','Dinh dưỡng','Cats Protection',CP+'caring-for-your-cat/diet/cats-and-drinking',
'Luôn để mèo tiếp cận nước sạch, thử bát rộng bằng gốm hoặc kim loại và đặt cách khu vực vệ sinh. Một số mèo thích nước chuyển động; lượng nước phụ thuộc thức ăn và sức khỏe. Nếu thói quen uống nước thay đổi bất thường, hỏi thú y.',
'mèo uống nước gì|nước uống cho mèo|mèo có cần nước sạch|bát nước mèo đặt đâu|mèo thích nước chảy|chọn bát uống cho mèo|nước cho kitten|mèo uống nước sạch|mèo nên dùng bát nước nào|đặt đài nước cho mèo|mèo uống ít nước nên bố trí bát thế nào|chuẩn bị nước uống mèo',
'mình nên để bát nước uống mèo ở đâu|mèo thích nước chuyển động dùng gì')
add('pet_toy_clean','Vệ sinh đồ dùng và đồ chơi thú cưng','all','Vệ sinh','CDC','https://www.cdc.gov/healthy-pets/about/cleaning-and-disinfecting-pet-supplies.html',
'Vệ sinh bát, đồ chơi, dây dắt và khu vực nghỉ thường xuyên theo vật liệu và hướng dẫn sản phẩm; rửa tay sau khi xử lý vật dụng. Giữ thú cưng tránh xa chất vệ sinh và chỉ dùng lại vật dụng khi an toàn.',
'rửa đồ chơi thú cưng|vệ sinh toy chó|làm sạch đồ chơi mèo|giặt đồ chơi cún|vệ sinh dây dắt chó|lau vật dụng pet|vệ sinh đồ chơi chó mèo|dọn đồ chơi mèo|rửa đồ dùng chơi của chó|làm sạch đồ chơi kitten|giặt đồ chơi thú cưng|vệ sinh đồ chơi pet',
'đồ chơi của cún có cần vệ sinh không|làm sạch toy mèo như thế nào')

docs.append(dict(id='food-safety',title='An toàn thực phẩm cho chó mèo',species='all',category='An toàn',keywords='thức ăn không phù hợp an toàn thực phẩm',text='Không cho chó mèo ăn thực phẩm không rõ độ an toàn hoặc dùng thuốc của người khi chưa hỏi thú y. Nếu nghi thú cưng ăn nhầm thực phẩm có hại, hãy liên hệ bác sĩ thú y kịp thời; không tự điều trị.',publisher='ASPCA',url=ASP+'aspca-poison-control/people-foods-avoid-feeding-your-pets',accessed='2026-12-26'))
# Repair older ambiguous seed; the water topic now has its own label.
for row in intents:
    if row['id']=='cat_nutrition':
        row['phrases']=[p for p in row['phrases'] if p!='cho mèo uống nước sạch không']
# Expand contrastive fallback with actual pet words, not just unrelated sentences.
next(r for r in intents if r['id']=='fallback')['phrases'] += [
 'viết code cho chó','lập trình website mèo','vẽ hình chó bằng css','giải toán cho mèo',
 'giá máy tính hình mèo','đặt tên nhân vật game chó','chó biết chơi bóng đá không',
 'tạo bài hát về mèo','đánh giá điện thoại cho người nuôi chó','bán xe chở chó',
 'tôi nuôi cá cảnh','chăm sóc hamster','chăm sóc vẹt','nuôi thỏ cần gì',
 'bạn có biết code không','làm bài tập về mèo trong toán'
]
# Keep manual seeds separately for audit. Synthetic variants are deliberately modest and labeled.
from copy import deepcopy
seeds=deepcopy(intents)
def key(x):
    import re
    return re.sub(r'[^a-z0-9]+',' ',normalize(x)).strip()
eval_keys={key(x['question']) for x in evaluation}
seen={}
for row in intents:
    kept=[]
    for p in row['phrases']:
        k=key(p)
        if k not in seen and k not in eval_keys:
            seen[k]=row['id']; kept.append(p)
    row['phrases']=kept
manual_count=len(seen)
for row in intents:
    if row['id'] in {'welcome','thanks'}: continue
    base=list(row['phrases'])
    for i,p in enumerate(base):
        # Two style variants; no separate unaccented copy (normalization already handles that).
        variants=[('mình muốn biết '+p) if i%2==0 else ('cho mình hỏi '+p),
                  p+(' với ạ' if i%2==0 else ' vậy bạn')]
        for v in variants:
            k=key(v)
            if k not in seen and k not in eval_keys:
                row['phrases'].append(v);seen[k]=row['id']
def write(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
write(ROOT/'intent_data/seed_phrases.json',seeds)
write(ROOT/'intent_data/intents.json',intents)
write(ROOT/'data/knowledge.json',docs)
write(ROOT/'intent_data/evaluation.json',evaluation)
write(ROOT/'intent_data/corpus_metadata.json',dict(intents=len(intents),documents=len(docs),manual_phrases=manual_count,
      synthetic_phrases=len(seen)-manual_count,training_phrases=len(seen),development_questions=len(evaluation)))
print(len(intents),len(docs),manual_count,len(seen),len(evaluation))
