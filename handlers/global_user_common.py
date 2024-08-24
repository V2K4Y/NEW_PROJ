from .global_user_base import GlobalUser_BaseHandler
from .global_user_base import userAccessRoleManager


class Login(GlobalUser_BaseHandler):
    def get(self):
        if self.current_user:
            self.redirect("/global_user")
        else:
            self.render("global_user/login.html")


class Logout(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        await self.logout_current_user()
        self.redirect("/global_user/login")


class Homepage(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/homepage.html")


class Clients(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/clients.html")


class PostSalesAutomation(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/post_sales_automation.html")


class PostSalesAutomationSupport(GlobalUser_BaseHandler):
    # TODO: Merge this with PostSalesAutomation
    @userAccessRoleManager
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render("global_user/post_sales_automation_support.html")

        elif action == 'get_all_clients':
            brand_name = self.get_argument('brand_name', None)
            product_category = self.get_argument("product_category", None)

            # Optional query parameters
            optional_q, optional_args = [], []
            if brand_name:
                brand_name = '%' + brand_name + '%'
                optional_q.append("(WLCM.meta_value ILIKE $1 OR WLC.domain ILIKE $1)")
                optional_args.append(brand_name)

            if product_category:
                product_category_to_column_map = {
                    "website": "is_website_delivered",
                    "app": "is_app_delivered",
                    "notes": "is_notes_delivered",
                }
                product_category_column = product_category_to_column_map.get(product_category)
                if product_category_column:
                    optional_q.append("PSD.%s IS FALSE" % product_category_column)
            else:
                optional_q.append("(PSD.is_website_delivered IS FALSE OR PSD.is_app_delivered IS FALSE OR PSD.is_notes_delivered IS FALSE)")

            # Response data structure
            response_ds = {
                "client_deals_data": [],
                "client_name_data": {},
                "client_feature_data": {},
                "app_created_data": {},
                "live_class_license_data": {},
                "zero_transaction_client_portals": [],
            }

            async with self.settings["pool"].acquire() as connection:
                ################### Get client deals data ####################
                q = """
                    SELECT WLC.ID, PSD.lead_squared_id, MIN(PSD.date_created) AS oldest_deal_date,
                        BOOL_AND(COALESCE(PSD.is_website_delivered, TRUE)) AS is_website_delivered,
                        BOOL_AND(COALESCE(PSD.is_app_delivered, TRUE)) AS is_app_delivered,
                        BOOL_AND(COALESCE(PSD.is_notes_delivered, TRUE)) AS is_notes_delivered
                    FROM eg_client_deals_for_post_sales AS PSD
                    LEFT JOIN eg_whitelabel_clients AS WLC ON WLC.lead_squared_customer_id = PSD.lead_squared_id
                    LEFT JOIN eg_whitelabel_client_meta AS WLCM ON WLCM.client_id = WLC.ID AND WLCM.meta_key = 'name_brand'
                    WHERE %s
                    GROUP BY WLC.ID, PSD.lead_squared_id
                    ORDER BY oldest_deal_date DESC;
                    """ % (" AND ".join(optional_q) if optional_q else "")
                db_result_clients = await connection.fetch(q, *optional_args)

                response_ds["client_deals_data"] = [
                    [
                        row["id"],
                        row["lead_squared_id"],
                        str(row["oldest_deal_date"]),
                        row["is_website_delivered"],
                        row["is_app_delivered"],
                        row["is_notes_delivered"],
                    ]
                    for row in db_result_clients
                ]

                # Create a list of client IDs for further queries
                client_ids = [row["id"] for row in db_result_clients]

                ################### Get client name data #####################

                q = """
                    SELECT client_id, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = ANY($1::INT[]) AND meta_key = 'name_brand';
                    """
                db_result_client_name = await connection.fetch(q, client_ids)
                response_ds["client_name_data"] = {
                    row["client_id"]: row["meta_value"] for row in db_result_client_name
                }

                ################### Get client feature data ###################

                q = """
                    SELECT client_id, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = ANY($1::INT[]) AND meta_key = 'ft_allow_runtime_revenue_sharing';
                    """
                db_result_client_feature_data = await connection.fetch(q, client_ids)
                response_ds["client_feature_data"] = {
                    row["client_id"]: row["meta_value"] for row in db_result_client_feature_data
                }

                ################### Get app created data ######################

                q = """
                    SELECT origin_wl_id, COUNT(1) > 0 AS is_app_created
                    FROM eg_android_app_packages
                    WHERE origin_wl_id = ANY($1::INT[])
                    GROUP BY origin_wl_id;
                    """
                db_result_app_created_data = await connection.fetch(q, client_ids)
                response_ds["app_created_data"] = {
                    row["origin_wl_id"]: row["is_app_created"] for row in db_result_app_created_data
                }

                ################# Get live class license data #################

                q = """
                    SELECT origin_wl_id, MAX(feature_expiry_date) AS live_class_license_expiry_date
                    FROM eg_global_user_transaction
                    WHERE origin_wl_id = ANY($1::INT[]) AND transaction_type = 2
                    GROUP BY origin_wl_id;
                    """
                db_result_live_class_license_data = await connection.fetch(q, client_ids)
                response_ds["live_class_license_data"] = {
                    row["origin_wl_id"]: str(row["live_class_license_expiry_date"]) for row in db_result_live_class_license_data
                }

                ############ Get client's portal making money data ############

                q = """
                    SELECT ARRAY_AGG(DISTINCT origin_wl_id)
                    FROM all_wl_client_payment_transactions
                    WHERE origin_wl_id = ANY($1::INT[]);
                    """
                zero_transaction_client_portals = await connection.fetchval(q, client_ids)
                if zero_transaction_client_portals:
                    response_ds["zero_transaction_client_portals"] = zero_transaction_client_portals

            return self.write_api_response(response_ds)


class ClientsPendingSettlement(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/clients_pending_settlement.html")


class WL_Client_Analytics_Sales(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        action = self.get_argument('action', None)
        if action == 'get_settlement_details':
            self.render("global_user/wl_client_analytics/settlement.html")
        else:
            self.render("global_user/wl_client_analytics/sales.html")


class WL_Client_Analytics_Earnings(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/wl_client_analytics/earnings.html")


class Sales_Team_Target(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/sales_team/target.html")


class Sales_Team_Performance(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/sales_team/performance.html")


class Revenue(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/revenue.html")


class AddClient(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/add_client.html")


class PaymentAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/analytics/payment_analytics.html")


class CohortAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/analytics/cohort_analytics.html")


class ExamBasedAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/analytics/exam_based_analytics.html")
