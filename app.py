from flask import Flask, render_template, jsonify, request
import xml.etree.ElementTree as ET
import urllib.request
import re
import traceback
import time

app = Flask(__name__)

# Cache variables
cached_releases = None
last_fetched = None

def make_links_absolute(html_content):
    if not html_content:
        return ""
    # Google Cloud relative links start with /bigquery or similar, let's rewrite them
    # Example: href="/bigquery/docs/" -> href="https://cloud.google.com/bigquery/docs/"
    html_content = re.sub(r'href="/([^"]*)"', r'href="https://cloud.google.com/\1"', html_content)
    # Ensure links open in a new tab and have proper classes/styles
    html_content = re.sub(r'<a ', r'<a target="_blank" rel="noopener noreferrer" class="release-link" ', html_content)
    return html_content

def clean_html_for_tweet(html_str):
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', ' ', html_str)
    # Replace multiple spaces/newlines with single space
    text = re.sub(r'\s+', ' ', text).strip()
    # Replace common HTML entities
    text = text.replace('&nbsp;', ' ')
    text = text.replace('&amp;', '&')
    text = text.replace('&lt;', '<')
    text = text.replace('&gt;', '>')
    text = text.replace('&quot;', '"')
    text = text.replace('&#39;', "'")
    return text

def parse_release_notes():
    url = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml'
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
    )
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    all_updates = []
    
    for entry in root.findall('atom:entry', ns):
        entry_title = entry.find('atom:title', ns).text
        entry_updated = entry.find('atom:updated', ns).text
        
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        entry_link = link_elem.attrib.get('href') if link_elem is not None else 'https://cloud.google.com/bigquery/docs/release-notes'
        
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ''
        
        if not content_html:
            continue
            
        content_html = make_links_absolute(content_html)
        
        # Parse by <h3>
        items = []
        matches = list(re.finditer(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', content_html, re.DOTALL))
        
        if matches:
            for idx, match in enumerate(matches):
                update_type = match.group(1).strip()
                update_body_html = match.group(2).strip()
                
                plain_text = clean_html_for_tweet(update_body_html)
                
                # Create a unique ID
                safe_type = re.sub(r'[^a-zA-Z0-9]', '_', update_type.lower())
                safe_date = re.sub(r'[^a-zA-Z0-9]', '_', entry_title.lower())
                item_id = f"{safe_date}_{idx}_{safe_type}"
                
                # Check for list items or nested HTML structure to make it look nicer
                # We will render it directly as HTML, so it is fine
                items.append({
                    'id': item_id,
                    'date': entry_title,
                    'updated_raw': entry_updated,
                    'type': update_type,
                    'html': update_body_html,
                    'text': plain_text,
                    'link': f"{entry_link}#{entry_title.replace(' ', '_')}"
                })
        else:
            # Fallback
            plain_text = clean_html_for_tweet(content_html)
            safe_date = re.sub(r'[^a-zA-Z0-9]', '_', entry_title.lower())
            item_id = f"{safe_date}_0_general"
            
            items.append({
                'id': item_id,
                'date': entry_title,
                'updated_raw': entry_updated,
                'type': 'Update',
                'html': content_html,
                'text': plain_text,
                'link': entry_link
            })
            
        all_updates.extend(items)
        
    return all_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global cached_releases, last_fetched
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    # Cache for 10 minutes (600 seconds)
    if force_refresh or not cached_releases or not last_fetched or (now - last_fetched > 600):
        try:
            cached_releases = parse_release_notes()
            last_fetched = now
        except Exception as e:
            traceback.print_exc()
            if cached_releases:
                return jsonify({
                    'status': 'warning',
                    'message': f'Failed to fetch fresh data: {str(e)}. Showing cached notes.',
                    'data': cached_releases,
                    'last_fetched': last_fetched
                })
            return jsonify({
                'status': 'error',
                'message': f'Failed to fetch release notes: {str(e)}',
                'data': []
            }), 500
            
    return jsonify({
        'status': 'success',
        'data': cached_releases,
        'last_fetched': last_fetched
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5005)
