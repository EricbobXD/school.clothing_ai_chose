import datetime,importlib.util,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('news',Path(__file__).with_name('refresh-news.py'));news=importlib.util.module_from_spec(spec);spec.loader.exec_module(news)
class NewsTests(unittest.TestCase):
 def setUp(self):self.now=datetime.datetime(2026,12,17,tzinfo=datetime.timezone.utc)
 def test_titles_only_dedup_and_safe_links(self):
  rss=b'<rss><channel><item><title>Winter jacket style</title><link>https://www.fashionbeans.com/article/jacket/</link><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate><description>DO NOT COPY</description></item><item><title>Winter jacket</title><link>javascript:alert(1)</link><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate></item><item><title>Winter jacket style</title><link>https://www.fashionbeans.com/article/jacket/</link><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate></item></channel></rss>'
  rows=news.parse_feed(rss,news.SOURCES[0],self.now);self.assertEqual(len(rows),1);self.assertNotIn('description',rows[0]);self.assertEqual(rows[0]['title'],'Winter jacket style')
 def test_weather_expiry_and_entities(self):
  xml='<rss><item><title>發布低溫特報</title><link>https://www.cwa.gov.tw/test</link><pubDate>Mon, 14 Dec 2026 00:00:00 GMT</pubDate></item></rss>'.encode()
  self.assertEqual(news.parse_feed(xml,news.SOURCES[2],self.now),[])
  with self.assertRaises(ValueError):news.parse_feed(b'<!DOCTYPE rss [<!ENTITY x "unsafe">]><rss/>',news.SOURCES[0],self.now)
 def test_source_domain_boundary(self):
  self.assertTrue(news.safe_url('https://www.vogue.com/article/a','vogue.com'))
  for url in ['https://vogue.com.evil.test/a','https://user@vogue.com/a','http://vogue.com/a','https://vogue.com:8080/a']:
   self.assertFalse(news.safe_url(url,'vogue.com'))
if __name__=='__main__':unittest.main()
