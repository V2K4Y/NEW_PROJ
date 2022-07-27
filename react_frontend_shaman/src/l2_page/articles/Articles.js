import { Component } from 'react';
import styles from "./Articles.module.css";
import ArticleImg from "../l2_assets/exam_updates.png";
import { egAPICall } from '../../Constant';

export class Articles extends Component {

    async getArticlesData() {
        let opt_req_parameters = {
            data: {
                'l2_id': this.props.l2_id,
                'action': 'get_about_exam_url'
            },
            method: 'POST'
        }
        let url = '/api/v1/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            let article_url = resp.result.data
            window.open(article_url,"_self");
        } else {
            alert(resp.msg);
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.articles_heading}> About Exam </div>
                    <div className={styles.articles_sub_content}>Get to know about the exam you are preparing</div>
                    <div className={`row ${styles.artciles_section_container}`}>
                        <div className="col-2 align-self-center" style={{ padding: "0" }}>
                            <img className={styles.articles_img} src={ArticleImg} alt="exam_update_img" />
                        </div>
                        <div className={`col-7 align-self-center ${styles.artciles_name}`}>{this.props.l2_name}</div>
                        <div className="col-3 align-self-center" style={{ padding: "0" }}><button className={styles.get_articles_detail_button} onClick={() => this.getArticlesData()}> Get details </button></div>
                    </div>
                </div>
            </div>
        )
    }
}

export default Articles