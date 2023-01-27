import { Component } from 'react'
import GibbonLine from '../GibbonLine'
import './GibbonFAQ.css'

class GibbonFAQ extends Component {
    constructor(props) {
        super(props)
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
            }
        ]
    }

    render() {
        return (
            <div className="row faq_container">
                <div className="col-12" style={{ marginLeft:'auto', marginRight:'auto' }}>
                    <div className='row'>
                        <div className="col-12 faq_main_heading">
                            FAQs
                            <div style={{ marginTop: '8px' }}>
                                <GibbonLine />
                            </div>
                        </div>
                    </div>
                    <div className="row accordion" id="accordion_faq">
                        {this.faqs_content.map((faqs_text, index) => {
                            return (
                                <div className="col-12 accordion-item" key={index} style={{ marginBottom: '2.5%', border: 'none' }}>
                                    <h2 className="accordion-header">
                                        <button className={`accordion-button ${index !== 0 ? 'collapsed' : ''} faq_ques_heading`} type="button" data-bs-toggle="collapse" data-bs-target={`#collapse${index + 1}`} aria-expanded={`${index === 0 ? 'true' : 'false'}`} aria-controls={`collapse${index + 1}`}>
                                            {faqs_text.question}
                                        </button>
                                    </h2>
                                    <div id={`collapse${index + 1}`} className={`accordion-collapse collapse ${index === 0 ? 'show' : ''} faq_ans_heading`} aria-labelledby={`heading${index + 1}`} data-bs-parent="#accordion_faq">
                                        <div className="accordion-body pb-3">
                                            {faqs_text.answer}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        )
    }
}

export default GibbonFAQ