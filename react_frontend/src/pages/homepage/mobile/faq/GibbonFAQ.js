import { Component } from 'react'
import GibbonLine from '../GibbonLine'
import DesktopLine from '../../desktop/DesktopLine'
import Accordion from 'react-bootstrap/Accordion'
import './GibbonFAQ.css'

class GibbonFAQ extends Component {
    constructor(props) {
        super(props)
        this.width = window.innerWidth
        this.faqs_content = [
            {
                question: "Do you provide content in bilingual language?",
                answer: "Gibbon provides content in bilingual language."
            },
            {
                question: "I don’t have any educational experience or business?",
                answer: "Anyone can teach from Maths to Music with Gibbon, all you need is passion to teach."
            },
            {
                question: "Can I customize my App or Website?",
                answer: "It is possible to do so but for heavy changes, you have to raise a request."
            },
            {
                question: "I already have my own website, can you provide whitelabel content?",
                answer: "Yes, we can provide content as per your requirements."
            },
            {
                question: "Can I integrate Gibbon into my website or app?",
                answer: "Gibbon’s Plug & Play solution can be integrated with any existing website or app."
            },
            {
                question: "What are the platforms where we can integrate Gibbon?",
                answer: "Gibbon provides multiple platform integration - Chrome, Android, IOS, Safari, Firefox, and more."
            }
        ]
    }

    render() {
        const is_mobile = this.width <= 992;
        return (
            <div className={`row ${is_mobile ? 'faq_container_mobile' : 'faq_container_desktop'}`}>
                <div className="col-12">
                    <div className='row'>
                        <div className={`col-12 ${is_mobile ? 'faq_main_heading_mobile' : 'faq_main_heading_desktop'}`}>
                            FAQs
                            <div style={{ marginTop: '8px' }}>
                                {is_mobile ? <GibbonLine /> : <DesktopLine />}
                            </div>
                        </div>
                    </div>
                    <Accordion defaultActiveKey="0">
                        {this.faqs_content.map((faqs_text, index) => {
                            return (
                                <Accordion.Item className={`${is_mobile ? 'accordion_items_mobile' : 'accordion_items_desktop'}`} eventKey={`${index}`} style={{ marginBottom: '1.6%' }} key={index}>
                                    <Accordion.Header className={`${is_mobile ? 'faq_ques_heading_mobile' : 'faq_ques_heading_desktop'} ${is_mobile ? '' : 'toggle_icon_desktop'}`}>{faqs_text.question}</Accordion.Header>
                                    <Accordion.Body className={`${is_mobile ? 'faq_ans_heading_mobile pb-3' : 'faq_ans_heading_desktop pb-2'}`}>
                                        {faqs_text.answer}
                                    </Accordion.Body>
                                </Accordion.Item>
                            );
                        })}
                    </Accordion>
                </div>
            </div>
        )
    }
}

export default GibbonFAQ